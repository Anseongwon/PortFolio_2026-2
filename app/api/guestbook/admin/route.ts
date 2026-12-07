import { requireAdminMutation } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const denial = await requireAdminMutation(request);
  if (denial) return denial;
  return Response.json({ authenticated: true });
}
