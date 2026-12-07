import { endAdminSession, getAdminSession, isSameOriginMutation } from "@/lib/admin-auth";
import { countUnreadGuestbookMessages } from "@/lib/guestbook";

export const runtime = "nodejs";

export async function GET() {
  const session = await getAdminSession();
  const unreadGuestbookCount = session ? await countUnreadGuestbookMessages().catch(() => null) : null;
  return Response.json({ session, unreadGuestbookCount }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ message: "이 사이트에서 다시 시도해주세요." }, { status: 403 });
  }
  if (!await endAdminSession()) {
    return Response.json({ message: "로그아웃을 완료하지 못했습니다. 잠시 후 다시 시도해주세요." }, { status: 503 });
  }
  return new Response(null, { status: 204 });
}
