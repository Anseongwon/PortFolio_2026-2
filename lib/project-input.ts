import "server-only";

import { randomUUID } from "node:crypto";
import { optionalText, projectImageSource, projectLink, projectSlugPattern } from "@/lib/project-fields";
import type { Project } from "@/types/project";

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function text(value: unknown, maximum: number) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

function textList(value: unknown, maximumItems: number, maximumLength: number) {
  return Array.isArray(value)
    ? value
        .map((item) => text(item, maximumLength))
        .filter(Boolean)
        .slice(0, maximumItems)
    : [];
}

export function parseProject(input: unknown, existingSlug?: string) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "프로젝트 정보를 확인해주세요." } as const;
  }
  const body = input as Record<string, unknown>;
  if (Object.hasOwn(body, "isPublic") && body.isPublic !== undefined && typeof body.isPublic !== "boolean") {
    return { error: "공개 상태를 확인해주세요." } as const;
  }
  const providedSlug = text(body.slug, 80).toLowerCase();
  const title = text(body.title, 80);
  const summary = text(body.summary, 300);
  const isPublic = body.isPublic !== false;
  const generatedSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 62).replace(/-$/, "");
  const slug = existingSlug || providedSlug || `${generatedSlug || "project"}-${randomUUID().slice(0, 8)}`;
  const type = body.type === "team" || body.type === "personal" ? body.type : undefined;
  const status =
    body.status === "completed"
      ? "completed"
      : body.status === "in-progress" || body.status === "maintenance"
        ? body.status
        : undefined;
  const startedAt = text(body.startedAt, 10);
  const endedAt = text(body.endedAt, 10);
  const period = text(body.period, 80);
  const role = text(body.role, 500);
  const techStack = textList(body.techStack, 20, 40);
  const features = textList(body.features, 20, 180);
  const thumbnail = projectImageSource(body.thumbnail);
  const lightThumbnail = projectImageSource(body.lightThumbnail);
  const githubUrl = projectLink(body.githubUrl);
  const demoUrl = projectLink(body.demoUrl);

  if (!projectSlugPattern.test(slug)) {
    return { error: "주소 이름은 영문 소문자, 숫자, 하이픈만 사용할 수 있습니다." } as const;
  }
  if (slug === "manage") {
    return { error: "관리 페이지에 사용 중인 주소입니다." } as const;
  }
  const fieldErrors: Record<string, string> = {};
  if (isPublic && !title) fieldErrors.title = "프로젝트 이름을 입력해주세요.";
  if (isPublic && !summary) fieldErrors.summary = "한 줄 소개를 입력해주세요.";
  if ((isPublic || optionalText(body.type)) && !type) fieldErrors.type = "개인 또는 팀을 선택해주세요.";
  if (startedAt && !validDate(startedAt)) fieldErrors.startedAt = "올바른 시작일을 입력해주세요.";
  if (endedAt && !validDate(endedAt)) fieldErrors.endedAt = "올바른 종료일을 입력해주세요.";
  else if (startedAt && endedAt && endedAt < startedAt) fieldErrors.endedAt = "종료일은 시작일보다 빠를 수 없습니다.";
  if (optionalText(body.githubUrl) && !githubUrl) fieldErrors.githubUrl = "HTTPS GitHub 주소를 입력해주세요.";
  if (optionalText(body.demoUrl) && !demoUrl) fieldErrors.demoUrl = "HTTPS 배포 주소를 입력해주세요.";
  if (Object.keys(fieldErrors).length) {
    return { error: "입력한 내용을 확인해주세요.", fieldErrors } as const;
  }
  if (
    (optionalText(body.thumbnail) && !thumbnail) || (optionalText(body.lightThumbnail) && !lightThumbnail)
  ) {
    return { error: "이미지는 사이트 내부 경로나 HTTPS 주소, 외부 링크는 HTTPS 주소를 입력해주세요." } as const;
  }

  if (Array.isArray(body.gallery) && body.gallery.length > 20) {
    return { error: "추가 이미지는 20장까지 등록할 수 있습니다." } as const;
  }
  const gallery = Array.isArray(body.gallery)
    ? body.gallery
        .slice(0, 20)
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const image = item as Record<string, unknown>;
          const src = projectImageSource(image.src);
          const imageTitle = text(image.title, 80);
          const alt = text(image.alt, 180);
          return src ? { src, title: imageTitle, alt } : null;
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
    : [];
  if (Array.isArray(body.gallery) && gallery.length !== body.gallery.length) {
    return { error: "추가 이미지의 경로를 확인해주세요." } as const;
  }

  let featureItems: Project["featureItems"];
  if (Array.isArray(body.featureItems)) {
    if (body.featureItems.length > 20) return { error: "주요 기능은 20개까지 등록할 수 있습니다." } as const;
    featureItems = body.featureItems.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const values = item as Record<string, unknown>;
      const name = text(values.name, 180);
      const description = text(values.description, 1500);
      return name || description ? [{ name, description }] : [];
    });
    if (isPublic && featureItems.some((item) => !item.name)) {
      return { error: "설명을 작성한 기능에는 기능 이름을 입력해주세요." } as const;
    }
  }

  const project: Project = {
    slug,
    title,
    summary,
    type,
    status,
    startedAt,
    endedAt: endedAt || undefined,
    period,
    learningTopic: text(body.learningTopic, 180) || undefined,
    role,
    overview: text(body.overview, 1500) || undefined,
    techStack,
    features: featureItems?.map(({ name }) => name).filter(Boolean) ?? features,
    featureItems,
    learnings: text(body.learnings, 1500) || undefined,
    thumbnail: thumbnail || undefined,
    lightThumbnail: lightThumbnail || undefined,
    includeThumbnailInGallery: body.includeThumbnailInGallery !== false,
    gallery: gallery.length ? gallery : undefined,
    githubUrl: githubUrl || undefined,
    demoUrl: demoUrl || undefined,
    demoPending: body.demoPending === true,
    architecture: text(body.architecture, 3000) || undefined,
    isPublic,
  };

  return { project } as const;
}
