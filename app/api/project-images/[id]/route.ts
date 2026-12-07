import { getAdminSession } from "@/lib/admin-auth";
import { readProjectImage } from "@/lib/project-images";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const [{ id }, session] = await Promise.all([params, getAdminSession()]);
    const image = await readProjectImage(id, Boolean(session));
    if (!image) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(image.data), {
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
