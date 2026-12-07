import "server-only";

import { Types } from "mongoose";
import { cleanText } from "@/lib/guestbook-helpers";
import { inspectIssueMarkdown } from "@/lib/issue-markdown";
import { categoryLabels, ISSUE_BODY_LIMIT, isIssueSlug, issueDifficulties, issueExternalUrl, statusLabels } from "@/lib/issue-filters";
import { requireDatabaseConnection } from "@/lib/mongodb";
import { getManagedProjectBySlug } from "@/lib/projects";
import IssueModel from "@/models/Issue";
import type { IssueCategory, IssueDifficulty, IssueStatus } from "@/types/issue";

export async function saveIssue(input: Record<string, unknown>) {
  const { slug, intent, id } = input;
  if ((slug !== undefined && (typeof slug !== "string" || !isIssueSlug(slug))) ||
      (!slug && (typeof id !== "string" || !/^[a-f0-9]{24}$/.test(id))) ||
      (intent !== "draft" && intent !== "publish")) {
    return { status: 400, message: "저장 요청을 확인해주세요." };
  }

  const title = cleanText(input.title);
  const body = cleanText(input.body);
  const difficulty = cleanText(input.difficulty);
  const status = cleanText(input.status);
  const category = cleanText(input.category);
  const projectSlug = cleanText(input.projectSlug);
  await requireDatabaseConnection();
  const identity = slug ? { slug } : { _id: new Types.ObjectId(id as string) };
  const current = await IssueModel.findOne(identity).select("slug isPublic projectSlug deletedAt").maxTimeMS(3000).lean();
  if ((slug && !current) || current?.deletedAt) return { status: 404, message: "이슈를 찾을 수 없습니다." };
  if (intent === "draft" && current?.isPublic) return { status: 409, message: "이미 공개된 이슈입니다. 화면을 다시 열어주세요." };
  const rawTags = cleanText(input.tags).split(",").map((tag) => tag.trim()).filter(Boolean);
  const techTags = [...new Map(rawTags.map((tag) => [tag.toLowerCase(), tag])).values()];
  const rawRefs = cleanText(input.references).split(/\r?\n/).map((reference) => reference.trim()).filter(Boolean);
  const references = [...new Set(rawRefs.map(issueExternalUrl))];
  const errors: Record<string, string> = {};
  const publish = intent === "publish";
  if (title.length > 160 || (publish && !title)) errors.title = "제목을 1~160자로 입력해주세요.";
  const markdown = body.length <= ISSUE_BODY_LIMIT ? inspectIssueMarkdown(body) : null;
  if (!markdown || (publish && !markdown.content)) errors.body = `본문 내용을 ${ISSUE_BODY_LIMIT.toLocaleString("ko-KR")}자 이하로 입력해주세요.`;
  if ((publish || difficulty) && !issueDifficulties.some((value) => value === difficulty)) errors.difficulty = "해결 난이도를 선택해주세요.";
  if ((publish || status) && !Object.hasOwn(statusLabels, status)) errors.status = "해결 상태를 선택해주세요.";
  if (category && !Object.hasOwn(categoryLabels, category)) errors.category = "문제 유형을 확인해주세요.";
  if (projectSlug && projectSlug !== current?.projectSlug && (!isIssueSlug(projectSlug) || !await getManagedProjectBySlug(projectSlug))) errors.projectSlug = "등록된 프로젝트를 선택해주세요.";
  if (techTags.length > 20 || rawTags.some((tag) => tag.length > 40)) errors.tags = "기술 태그는 40자 이하로 최대 20개까지 입력해주세요.";
  if (references.includes("") || references.length > 10 || [...references, ...rawRefs].some((url) => url.length > 500)) {
    errors.references = "500자 이하의 HTTP 또는 HTTPS 주소를 줄마다 하나씩, 최대 10개 입력해주세요.";
  }
  if (Object.keys(errors).length) return { status: 400, message: "입력 내용을 확인해주세요.", errors };

  const imageRefs = markdown?.images ?? [];
  const fields = {
    title, body, projectSlug, techTags, references, imageRefs, isPublic: publish,
    difficulty: difficulty as IssueDifficulty || undefined,
    status: status as IssueStatus || undefined,
    category: category as IssueCategory || undefined,
  };
  if (current) {
    const values = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
    const removed = Object.fromEntries(Object.entries(fields).filter(([, value]) => value === undefined).map(([key]) => [key, 1]));
    const updated = await IssueModel.updateOne(
      { _id: current._id, deletedAt: { $exists: false }, ...(!publish && { isPublic: { $ne: true } }) },
      { $set: values, $unset: removed }, { runValidators: true },
    ).maxTimeMS(3000);
    if (!updated.matchedCount) return { status: 409, message: "이슈의 공개 상태가 변경되었습니다. 화면을 다시 열어주세요." };
    return { slug: current.slug, isPublic: publish };
  }
  const year = new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Asia/Seoul" }).format();
  const newSlug = `issue-${id}`;
  const issueNumber = `DEV-${year}-${BigInt(`0x${id}`).toString().padStart(3, "0")}`;
  await IssueModel.create({ ...identity, ...fields, slug: newSlug, issueNumber });
  return { slug: newSlug, isPublic: publish };
}

export async function deleteIssue(slug: string) {
  await requireDatabaseConnection();
  const result = await IssueModel.updateOne(
    { slug, deletedAt: { $exists: false } },
    { $set: { deletedAt: new Date(), isPublic: false } },
  ).maxTimeMS(3000);
  return result.matchedCount > 0;
}
