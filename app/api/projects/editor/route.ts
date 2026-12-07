import { saveProject } from "@/app/projects/actions";
import { requireAdminMutation } from "@/lib/admin-auth";

export const runtime = "nodejs";
const limit = 128 * 1024;

export async function POST(request: Request) {
  const denial = await requireAdminMutation(request);
  if (denial) return denial;
  const reader = request.body?.getReader();
  if (!reader) return Response.json({ error: "저장할 내용을 확인해주세요." }, { status: 400 });

  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let text = "";
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => {});
        return Response.json({ error: "저장할 내용이 너무 깁니다." }, { status: 413 });
      }
      text += decoder.decode(value, { stream: true });
    }
    const body = JSON.parse(text + decoder.decode()) as {
      input?: unknown; slug?: string; intent?: "draft" | "publish"; draftId?: string;
    } | null;
    if (!body || (body.intent !== "draft" && body.intent !== "publish")) {
      return Response.json({ error: "저장 방식을 확인해주세요." }, { status: 400 });
    }
    const result = await saveProject(body.input, body.slug, { intent: body.intent, draftId: body.draftId });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "저장 요청을 처리하지 못했습니다." }, { status: 400 });
  }
}
