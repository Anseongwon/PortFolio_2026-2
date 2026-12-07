"use server";

import { redirect, RedirectType } from "next/navigation";
import { startAdminSession } from "@/lib/admin-auth";
import { getAdminReturnPath } from "@/lib/admin-return-path";

export async function loginAdmin(form: FormData) {
  const returnPath = getAdminReturnPath(form.get("returnTo"));
  const result = await startAdminSession(form.get("key"), form.get("username"));
  if (result !== "authenticated") {
    const query = new URLSearchParams({ access: result, returnTo: returnPath });
    redirect(`/admin/login?${query}`, RedirectType.replace);
  }
  redirect(returnPath, RedirectType.replace);
}

