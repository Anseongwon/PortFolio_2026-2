import Link from "next/link";
import { redirect } from "next/navigation";
import IssueEditor from "@/components/issues/IssueEditor";
import { getAdminSession } from "@/lib/admin-auth";
import { getManagedProjects } from "@/lib/projects";
import styles from "@/app/issues/issues.module.css";

export default async function NewIssuePage() {
  if (!await getAdminSession()) redirect("/admin/login");
  const projects = await getManagedProjects().catch(() => []);
  return (
    <>
      <Link className={`${styles.adminAction} glass-control`} href="/issues" lang="en">← issue list</Link>
      <IssueEditor projects={projects.map(({ slug, title }) => ({ slug, title: title || "제목 없는 프로젝트" }))} published={false} />
    </>
  );
}
