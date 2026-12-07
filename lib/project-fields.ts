export const projectSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const projectEditableFields = [
  "title", "summary", "type", "status", "startedAt", "endedAt", "period", "learningTopic",
  "role", "overview", "techStack", "features", "featureItems", "learnings", "thumbnail",
  "lightThumbnail", "includeThumbnailInGallery", "gallery", "githubUrl", "demoUrl", "demoPending",
  "architecture", "isPublic",
] as const;

export type ProjectEditableField = (typeof projectEditableFields)[number];

export function optionalText(value: unknown) {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

export function projectImageSource(value: unknown) {
  const source = optionalText(value);
  if (source && /^\/(?![\/\\])/.test(source) && !/[\\\u0000-\u001f]/.test(source)) return source;
  return projectLink(source);
}

export function projectLink(value: unknown) {
  const source = optionalText(value);
  if (!source || !/^https:\/\//i.test(source)) return undefined;
  try {
    const url = new URL(source);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function projectFilter(value: string | null | undefined) {
  return value === "personal" || value === "team" ? value : "";
}
