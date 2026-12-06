import "server-only";

import {
  createProjectSearchDocuments,
  localSearchDocuments,
} from "@/data/search-content";
import { connectToDatabase } from "@/lib/mongodb";
import { getProjects } from "@/lib/projects";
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

export async function getSearchDocuments(): Promise<SearchDocument[]> {
  const [projects, storedDocuments] = await Promise.all([
    getProjects(),
    getStoredSearchDocuments(),
  ]);
  const documents = new Map(
    localSearchDocuments.map((document) => [document.id, document]),
  );

  for (const document of storedDocuments) {
    if (document.isPublic) {
      documents.set(document.id, document);
    } else {
      documents.delete(document.id);
    }
  }

  return [...documents.values(), ...createProjectSearchDocuments(projects)];
}
