import Link from "next/link";
import { redirect } from "next/navigation";

import PageShell from "@/components/layout/PageShell";
import ProjectManagement from "@/components/projects/ProjectManagement";
import { getAdminSession } from "@/lib/admin-auth";
import { getManagedProjects } from "@/lib/projects";
import styles from "../projects.module.css";

export default async function ManageProjectsPage() {
  if (!await getAdminSession()) redirect("/admin/login");
  const projects = await getManagedProjects().catch(() => null);

  return (
    <PageShell className={`projects-page ${styles.listPage}`}>
      <div className={styles.management}>
        <div className={styles.managementLinks}>
          <Link className={`${styles.button} glass-control`} href="/projects" lang="en">← project list</Link>
        </div>
        <ProjectManagement projects={projects} />
      </div>
    </PageShell>
  );
}
