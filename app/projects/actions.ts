"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import { projectEditableFields, projectSlugPattern } from "@/lib/project-fields";
import { parseProject } from "@/lib/project-input";
import { projectUploadsExist } from "@/lib/project-images";
import { createProject, getManagedProjectBySlug, ProjectSlugConflictError, updateProject } from "@/lib/projects";

export async function saveProject(
  input: unknown,
  editingSlug?: string,
  options?: { intent: "draft" | "publish"; draftId?: string },
) {
  if (!await getAdminSession()) return { error: "관리자 인증이 만료되었습니다. 다시 로그인해주세요.", needsLogin: true } as const;
  if (editingSlug !== undefined && (typeof editingSlug !== "string" || editingSlug.length > 80 || !projectSlugPattern.test(editingSlug))) {
    return { error: "프로젝트 주소를 확인해주세요." } as const;
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "프로젝트 정보를 확인해주세요." } as const;
  const draftOnly = options?.intent === "draft";
  const draftId = options?.draftId;
  if (draftId !== undefined && (typeof draftId !== "string" || !/^[a-f0-9]{32}$/.test(draftId))) {
    return { error: "초안 주소를 확인해주세요." } as const;
  }
  const target = editingSlug || (draftId ? `project-${draftId}` : undefined);
  const values: Record<string, unknown> = {
    ...(input as Record<string, unknown>),
    ...(options ? { isPublic: !draftOnly } : {}),
  };
  const fields = projectEditableFields.filter((field) => Object.hasOwn(values, field));
  if (fields.includes("featureItems") && !fields.includes("features")) fields.push("features");

  try {
    const current = target ? await getManagedProjectBySlug(target) : null;
    if (editingSlug && !current) return { error: "프로젝트를 찾을 수 없습니다." } as const;
    if (draftOnly && current?.isPublic) return { error: "이미 공개된 프로젝트입니다. 다시 열어 확인해주세요." } as const;
    if (current && !fields.length) return { project: current } as const;
    const changes = Object.fromEntries(fields.map((field) => [field, values[field]]));
    const result = parseProject(current ? { ...current, ...changes } : { ...changes, slug: target ?? values.slug }, target);
    if ("error" in result) return { error: result.error, fieldErrors: result.fieldErrors } as const;
    if (result.project.isPublic && !await projectUploadsExist({ ...current, ...result.project })) {
      return { error: "업로드한 이미지 일부를 찾을 수 없습니다. 교체하거나 제거해주세요." } as const;
    }
    const project = current
      ? await updateProject(result.project, fields, draftOnly)
      : await createProject(result.project);
    if (!project) return { error: "프로젝트를 찾을 수 없습니다." } as const;
    if (!draftOnly) {
      revalidatePath("/projects");
      revalidatePath("/projects/manage");
      revalidatePath(`/projects/${project.slug}`);
    }
    return { project } as const;
  } catch (error) {
    if (error instanceof ProjectSlugConflictError || (
      typeof error === "object" && error && "code" in error && error.code === 11000
    )) {
      return { error: "이미 사용 중인 프로젝트 주소입니다." } as const;
    }
    return { error: "프로젝트를 저장하지 못했습니다. 잠시 후 다시 시도해주세요." } as const;
  }
}

export async function duplicateProject(form: FormData) {
  if (!await getAdminSession()) redirect("/admin/login");
  const slug = form.get("source");
  if (typeof slug !== "string" || slug.length > 80 || !projectSlugPattern.test(slug)) {
    redirect("/projects/manage/new?copy=failed");
  }
  let copySlug: string;
  try {
    const source = await getManagedProjectBySlug(slug);
    if (!source) throw new Error();
    const includeImages = form.get("images") === "on";
    const suffix = " — 복사본";
    const copy = await createProject({
      ...source,
      slug: `project-${crypto.randomUUID().replaceAll("-", "")}`,
      title: (source.title || "제목 없는 프로젝트").slice(0, 80 - suffix.length) + suffix,
      isPublic: false,
      updatedAt: undefined,
      startedAt: "",
      endedAt: undefined,
      period: "",
      status: undefined,
      githubUrl: undefined,
      demoUrl: undefined,
      demoPending: false,
      ...(!includeImages ? {
        thumbnail: undefined, lightThumbnail: undefined, architectureImage: undefined, gallery: undefined,
        includeThumbnailInGallery: true,
      } : {}),
    });
    copySlug = copy.slug;
  } catch {
    redirect("/projects/manage/new?copy=failed");
  }
  revalidatePath("/projects/manage");
  redirect(`/projects/manage/${copySlug}`);
}
