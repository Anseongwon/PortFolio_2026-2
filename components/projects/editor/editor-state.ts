import type { Project } from "@/types/project";

export type Screen = { id: string; src: string; title: string; alt: string };
export type Feature = { id: string; name: string; description: string };

export type EditorValues = {
  title: string; summary: string; type: NonNullable<Project["type"]> | "";
  thumbnail: string; techStack: string[]; includeThumbnailInGallery: boolean;
  overview: string; gallery: Screen[]; featureItems: Feature[]; role: string;
  architecture: string; learnings: string; githubUrl: string; demoUrl: string;
  startedAt: string; endedAt: string; period: string; status: NonNullable<Project["status"]> | "";
};

export function initialValues(project?: Project): EditorValues {
  const featureItems = project?.featureItems ?? project?.features.map((name) => ({
    name,
    description: project.featureDetails && Object.hasOwn(project.featureDetails, name) ? project.featureDetails[name] : "",
  })) ?? [];
  return {
    title: project?.title ?? "", summary: project?.summary ?? "", type: project?.type ?? "",
    thumbnail: project?.thumbnail ?? "", techStack: project?.techStack ?? [],
    includeThumbnailInGallery: project?.includeThumbnailInGallery !== false,
    overview: project?.overview ?? "", role: project?.role ?? "", architecture: project?.architecture ?? "", learnings: project?.learnings ?? "",
    githubUrl: project?.githubUrl ?? "", demoUrl: project?.demoUrl ?? "",
    startedAt: project?.startedAt ?? "", endedAt: project?.endedAt ?? "", period: project?.period ?? "", status: project?.status ?? "",
    gallery: (project?.gallery ?? []).map((image, index) => ({ ...image, id: `screen-${index}` })),
    featureItems: featureItems.map((item, index) => ({ id: `feature-${index}`, name: item.name, description: item.description ?? "" })),
  };
}

export function editorPayload(values: EditorValues) {
  return {
    ...values,
    gallery: values.gallery.filter(({ src }) => src.trim()).map(({ src, title, alt }) => ({ src, title, alt })),
    featureItems: values.featureItems.filter(({ name, description }) => name.trim() || description.trim()).map(({ name, description }) => ({ name, description })),
  };
}

export function editorChanges(value: ReturnType<typeof editorPayload>, baseline: ReturnType<typeof editorPayload>) {
  return Object.fromEntries(Object.entries(value).filter(([key, field]) =>
    JSON.stringify(field) !== JSON.stringify(baseline[key as keyof typeof baseline]),
  ));
}

export function reorder<T>(items: T[], index: number, offset: number): T[] {
  const next = index + offset;
  if (next < 0 || next >= items.length) return items;
  const result = [...items];
  const [moved] = result.splice(index, 1);
  result.splice(next, 0, moved);
  return result;
}
