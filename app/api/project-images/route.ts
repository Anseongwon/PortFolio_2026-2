import { requireAdminMutation } from "@/lib/admin-auth";
import { ImageUploadError, saveImageUpload } from "@/lib/project-images";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const denial = await requireAdminMutation(request);
  if (denial) return denial;
  try {
    return Response.json({ src: await saveImageUpload(request) }, { status: 201 });
  } catch (error) {
    return error instanceof ImageUploadError
      ? Response.json({ message: error.message }, { status: error.status })
      : Response.json({ message: "이미지를 업로드하지 못했습니다. 다시 시도해주세요." }, { status: 503 });
  }
}
