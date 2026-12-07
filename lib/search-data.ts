import "server-only";

import {
  createProjectSearchDocuments,
  localSearchDocuments,
} from "@/data/search-content";
import { connectToDatabase } from "@/lib/mongodb";
import { getProjects } from "@/lib/projects";
import { getIssueBody } from "@/lib/issue-body";
import IssueModel from "@/models/Issue";
import SearchContent from "@/models/SearchContent";
import type { SearchDocument } from "@/types/search";

async function getStoredSearchDocuments(): Promise<SearchDocument[]> {
  try {
    const connection = await connectToDatabase();

    if (!connection) return [];

    return await SearchContent.find({ page: { $ne: "projects" } })
      .select("-_id id page pageLabel title section content keywords url isPublic")
      .maxTimeMS(3000)
      .lean<SearchDocument[]>();
  } catch {
    return [];
  }
}

async function getIssueSearchDocuments(): Promise<SearchDocument[]> {
  try {
    if (!await connectToDatabase()) return [];
    const issues = await IssueModel.find({ isPublic: true })
      .select("slug title body summary symptoms attempts cause resolution outcome techTags")
      .maxTimeMS(3000).lean();
    return issues.map((issue) => ({
      id: `issue-${issue.slug}`, page: "issues", pageLabel: "Dev Issues", title: issue.title,
      section: "개발 기록", content: getIssueBody(issue), keywords: issue.techTags ?? [],
      url: `/issues/${encodeURIComponent(issue.slug)}#overview`, isPublic: true,
    }));
  } catch {
    return [];
  }
}

export async function getSearchDocuments(): Promise<SearchDocument[]> {
  const [projects, storedDocuments, issues] = await Promise.all([
    getProjects().catch(() => []),
    getStoredSearchDocuments(),
    getIssueSearchDocuments(),
  ]);
  const documents = new Map(
    localSearchDocuments.map((document) => [document.id, document]),
  );

  for (const document of storedDocuments) {
    if (document.url === "/about#q-and-a") continue;
    if (document.page === "issues" && document.url.startsWith("/issues/")) continue;
    if (document.isPublic) {
      documents.set(document.id, document);
    } else {
      documents.delete(document.id);
    }
  }

  return [...documents.values(), ...createProjectSearchDocuments(projects), ...issues];
}
