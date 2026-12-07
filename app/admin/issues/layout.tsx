import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import PageShell from "@/components/layout/PageShell";
import { getAdminSession } from "@/lib/admin-auth";
import styles from "@/app/issues/issues.module.css";

export default async function IssueAdminLayout({ children }: { children: ReactNode }) {
  if (!await getAdminSession()) redirect("/admin/login");
  return <PageShell className={`issues-page ${styles.shell} ${styles.listShell}`}><div className={styles.content}>{children}</div></PageShell>;
}
