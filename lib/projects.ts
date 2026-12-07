import "server-only";

import { cache } from "react";

import { projects as staticProjects } from "@/data/projects";
import { connectToDatabase, requireDatabaseConnection } from "@/lib/mongodb";
import { optionalText, projectImageSource, projectLink, projectSlugPattern, type ProjectEditableField } from "@/lib/project-fields";
import ProjectModel from "@/models/Project";
import type { Project } from "@/types/project";

export class ProjectSlugConflictError extends Error {
  constructor() {
    super("이미 사용 중인 프로젝트 주소입니다.");
    this.name = "ProjectSlugConflictError";
  }
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.flatMap((item) => optionalText(item) ?? []) : [];
}

function isPublicProject(document: Record<string, unknown>) {
  return document.isPublic !== false
    && document.status !== "draft"
    && !["private", "draft", "unpublished"].includes(String(document.visibility ?? ""));
}

function serializeProject(document: unknown): Project {
  const project = document as Record<string, unknown>;
  const gallery = Array.isArray(project.gallery)
    ? project.gallery.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const image = item as Record<string, unknown>;
        const src = projectImageSource(image.src);
        if (!src) return [];
        return [{ src, title: optionalText(image.title) ?? "", alt: optionalText(image.alt) ?? "" }];
      })
    : [];

  return {
    slug: String(project.slug ?? ""),
    title: optionalText(project.title) ?? "",
    summary: optionalText(project.summary) ?? "",
    type: project.type === "team" || project.type === "personal" ? project.type : isPublicProject(project) ? "personal" : undefined,
    status: project.status === "completed" || project.status === "in-progress" || project.status === "maintenance" ? project.status : undefined,
    startedAt: optionalText(project.startedAt) ?? "",
    endedAt: optionalText(project.endedAt),
    period: optionalText(project.period) ?? "",
    learningTopic: optionalText(project.learningTopic),
    role: optionalText(project.role) ?? "",
    overview: optionalText(project.overview),
    techStack: stringList(project.techStack),
    features: stringList(project.features),
    featureItems: Array.isArray(project.featureItems) ? project.featureItems.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const { name, description } = item as Record<string, unknown>;
      const label = optionalText(name);
      const detail = optionalText(description);
      return label || detail ? [{ name: label ?? "", description: detail }] : [];
    }) : undefined,
    learnings: optionalText(project.learnings),
    thumbnail: projectImageSource(project.thumbnail),
    lightThumbnail: projectImageSource(project.lightThumbnail),
    includeThumbnailInGallery: project.includeThumbnailInGallery !== false,
    gallery: gallery.length ? gallery : undefined,
    githubUrl: projectLink(project.githubUrl),
    demoUrl: projectLink(project.demoUrl),
    demoPending: Boolean(project.demoPending),
    isPublic: isPublicProject(project),
    updatedAt: project.updatedAt instanceof Date && Number.isFinite(project.updatedAt.getTime())
      ? project.updatedAt.toISOString() : undefined,
    architecture: optionalText(project.architecture),
    architectureImage: projectImageSource(project.architectureImage),
    featureDetails: project.featureDetails && typeof project.featureDetails === "object"
      ? Object.fromEntries(Object.entries(project.featureDetails).flatMap(([key, value]) => {
          const description = optionalText(value);
          return description ? [[key, description]] : [];
        }))
      : undefined,
  };
}

export async function getManagedProjects() {
  const originals = staticProjects.map((project) => serializeProject(project));
  if (!await connectToDatabase()) return originals;

  const stored = await ProjectModel.find({}).maxTimeMS(3000).lean();
  const merged = new Map(originals.map((project) => [
    project.slug, { project, date: project.startedAt },
  ]));

  for (const record of stored) {
    const project = serializeProject(record);
    merged.set(project.slug, {
      project,
      date: project.startedAt || (record.createdAt instanceof Date ? record.createdAt.toISOString() : ""),
    });
  }

  return [...merged.values()].sort((a, b) => b.date.localeCompare(a.date)).map(({ project }) => project);
}

export async function getProjects() {
  return (await getManagedProjects()).filter((project) => project.isPublic !== false);
}

export const getProjectBySlug = cache(async (slug: string) => {
  if (slug.length > 80 || !projectSlugPattern.test(slug)) return null;
  const original = staticProjects.find((project) => project.slug === slug);
  try {
    const stored = await connectToDatabase()
      ? await ProjectModel.findOne({ slug }).maxTimeMS(3000).lean()
      : null;
    const project = stored ? serializeProject(stored) : original ? serializeProject(original) : null;
    return project?.isPublic === false ? null : project;
  } catch (error) {
    console.error("MongoDB 프로젝트를 불러오지 못했습니다.", error);
    return null;
  }
});

export async function createProject(input: Project) {
  await requireDatabaseConnection();

  if (staticProjects.some((project) => project.slug === input.slug)) {
    throw new ProjectSlugConflictError();
  }

  const existing = await ProjectModel.exists({ slug: input.slug });
  if (existing) throw new ProjectSlugConflictError();

  const project = await ProjectModel.create(input);
  return serializeProject(project.toObject());
}

export async function getManagedProjectBySlug(slug: string) {
  await requireDatabaseConnection();
  const stored = await ProjectModel.findOne({ slug }).maxTimeMS(3000).lean();
  const original = stored ?? staticProjects.find((item) => item.slug === slug);
  return original ? serializeProject(original) : null;
}

export async function updateProject(input: Project, fields: ProjectEditableField[], draftsOnly = false) {
  await requireDatabaseConnection();
  const original = staticProjects.find((project) => project.slug === input.slug);
  const set: Record<string, unknown> = {};
  const unset: Record<string, 1> = {};
  for (const field of fields) {
    if (input[field] === undefined) unset[field] = 1;
    else set[field] = input[field];
  }
  if (fields.includes("isPublic")) {
    unset.visibility = 1;
    if (input.status === undefined) unset.status = 1;
  }

  const insert = original
    ? Object.fromEntries(Object.entries(original).filter(([field]) => field !== "slug" && !Object.hasOwn(set, field) && !Object.hasOwn(unset, field)))
    : {};
  const project = await ProjectModel.findOneAndUpdate(
    { slug: input.slug, ...(draftsOnly ? {
      $or: [{ isPublic: false }, { status: "draft" }, { visibility: { $in: ["private", "draft", "unpublished"] } }],
    } : {}) },
    {
      $set: set,
      $unset: unset,
      ...(original ? { $setOnInsert: insert } : {}),
    },
    { new: true, runValidators: true, upsert: Boolean(original) && !draftsOnly, strict: false },
  ).lean();
  return project ? serializeProject(project) : null;
}
