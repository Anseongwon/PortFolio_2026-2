export const PROJECT_IMAGE_LIMIT = 4 * 1024 * 1024;
export const PROJECT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PROJECT_IMAGE_PREFIX = "/api/project-images/";

export function projectImageId(source: string) {
  return /^\/api\/project-images\/([a-f0-9]{24})$/.exec(source)?.[1];
}
