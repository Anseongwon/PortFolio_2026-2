import "server-only";

import type { PipelineStage, QueryFilter } from "mongoose";

import { ISSUE_PAGE_SIZE, escapeIssueSearch, hasIssueFilters, isIssueSlug, issueDifficulties, type IssueFilters } from "@/lib/issue-filters";
import { requireDatabaseConnection } from "@/lib/mongodb";
import { getProjectBySlug } from "@/lib/projects";
import IssueModel from "@/models/Issue";
import type { IssueDetail, IssueListResult, IssueRow } from "@/types/issue";

const listProjection = {
  _id: 0, slug: 1, projectSlug: 1, title: 1, createdAt: 1, difficulty: 1, status: 1,
  commentCount: { $ifNull: [{ $arrayElemAt: ["$counts.total", 0] }, 0] },
} as const;

export async function getPublicIssues(filters: IssueFilters): Promise<IssueListResult> {
  await requireDatabaseConnection();
  const project = filters.project && await getProjectBySlug(filters.project) ? filters.project : "";
  const match: QueryFilter<IssueDetail> = { isPublic: true };
  if (project) match.projectSlug = project;
  if (filters.difficulty) match.difficulty = filters.difficulty;
  if (filters.category) {
    match.category = filters.category === "server"
      ? { $in: ["server", "deployment"] }
      : filters.category;
  }
  if (filters.q) {
    const regex = { $regex: escapeIssueSearch(filters.q), $options: "i" };
    match.$or = [
      { title: regex }, { body: regex }, { techTags: regex },
      ...["summary", "symptoms", "attempts", "cause", "resolution", "outcome"].map((field) => ({
        body: { $exists: false }, [field]: regex,
      })),
    ];
  }

  const total = await IssueModel.countDocuments(match).maxTimeMS(3000);
  if (total === 0) {
    const hasPublishedIssues = hasIssueFilters({ ...filters, project })
      && Boolean(await IssueModel.exists({ isPublic: true }).maxTimeMS(3000));
    return { items: [], total, page: 1, hasPublishedIssues };
  }

  const page = filters.page <= Math.ceil(total / ISSUE_PAGE_SIZE) ? filters.page : 1;
  const direction = filters.sort === "oldest" ? 1 : -1;
  const sort: PipelineStage.Sort["$sort"] = { createdAt: direction, _id: direction };
  const pipeline: PipelineStage[] = [{ $match: match }];

  if (filters.sort === "hardest" || filters.sort === "easiest") {
    pipeline.push({ $addFields: { difficultyRank: { $indexOfArray: [issueDifficulties, "$difficulty"] } } });
    pipeline.push({ $sort: { difficultyRank: filters.sort === "hardest" ? -1 : 1, ...sort } });
  } else {
    pipeline.push({ $sort: sort });
  }

  const items = await IssueModel.aggregate<IssueRow>([
    ...pipeline,
    { $skip: (page - 1) * ISSUE_PAGE_SIZE },
    { $limit: ISSUE_PAGE_SIZE },
    { $lookup: {
      from: "issue_suggestions", localField: "_id", foreignField: "issueId", as: "counts",
      pipeline: [{ $match: { hidden: false } }, { $count: "total" }],
    } },
    { $project: listProjection },
  ]).option({ maxTimeMS: 3000 });

  return { items, total, page, hasPublishedIssues: true };
}

export async function getPublicIssue(slug: string) {
  if (!isIssueSlug(slug)) return null;
  await requireDatabaseConnection();
  return IssueModel.findOne({ slug, isPublic: true }).maxTimeMS(3000).lean();
}

export async function getManagedIssue(slug: string) {
  if (!isIssueSlug(slug)) return null;
  await requireDatabaseConnection();
  return IssueModel.findOne({ slug, deletedAt: { $exists: false } }).maxTimeMS(3000).lean();
}

export async function getManagedIssues(q: string, visibility: string, status: string, page: number) {
  await requireDatabaseConnection();
  const match: QueryFilter<IssueDetail> = { deletedAt: { $exists: false } };
  if (q) match.title = { $regex: escapeIssueSearch(q), $options: "i" };
  if (visibility === "public") match.isPublic = true;
  if (visibility === "draft") match.isPublic = { $ne: true };
  if (status === "unresolved" || status === "partial" || status === "resolved") match.status = status;
  const total = await IssueModel.countDocuments(match).maxTimeMS(3000);
  const current = Math.min(page, Math.max(1, Math.ceil(total / 20)));
  const issues = await IssueModel.find(match).select("slug title status isPublic updatedAt")
    .sort({ updatedAt: -1, _id: -1 }).skip((current - 1) * 20).limit(20).maxTimeMS(3000).lean();
  return { issues, total, page: current };
}
