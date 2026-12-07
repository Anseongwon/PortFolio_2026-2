import { revalidatePath } from "next/cache";

import { requireAdminMutation } from "@/lib/admin-auth";
import {
  createProject,
  getProjects,
  ProjectSlugConflictError,
} from "@/lib/projects";
import { isDatabaseUnavailableError } from "@/lib/mongodb";
import { parseProject } from "@/lib/project-input";
import { projectUploadsExist } from "@/lib/project-images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ projects: await getProjects() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ message: "프로젝트 목록을 불러오지 못했습니다." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const denial = await requireAdminMutation(request);
  if (denial) return denial;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const result = parseProject(body);
    if ("error" in result) {
      return Response.json({ message: result.error }, { status: 400 });
    }
    if (result.project.isPublic && !await projectUploadsExist(result.project)) {
      return Response.json({ message: "업로드한 이미지를 확인해주세요." }, { status: 400 });
    }

    const project = await createProject(result.project);
    revalidatePath("/projects");
    revalidatePath("/projects/manage");
    revalidatePath(`/projects/${project.slug}`);

    return Response.json({ project }, { status: 201 });
  } catch (error) {
    if (error instanceof ProjectSlugConflictError) {
      return Response.json({ message: error.message }, { status: 409 });
    }
    if (isDatabaseUnavailableError(error)) {
      return Response.json(
        { message: "데이터베이스에 연결할 수 없습니다. 잠시 후 다시 시도해주세요." },
        { status: 503 },
      );
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return Response.json(
        { message: "이미 사용 중인 프로젝트 주소입니다." },
        { status: 409 },
      );
    }

    console.error("프로젝트 등록 실패", error);
    return Response.json(
      { message: "프로젝트를 저장하지 못했습니다. 잠시 후 다시 시도해주세요." },
      { status: 500 },
    );
  }
}
