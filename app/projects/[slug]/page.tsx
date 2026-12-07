import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminEditLink } from "@/components/layout/AdminListActions";
import PageShell from "@/components/layout/PageShell";
import ProjectDetailContent from "@/components/projects/ProjectDetailContent";
import { getAdminSession } from "@/lib/admin-auth";
import { projectFilter } from "@/lib/project-fields";
import { getProjectBySlug } from "@/lib/projects";
import styles from "../projects.module.css";

type ProjectDetailPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ type?: string | string[] }>;
};

export async function generateMetadata({ params }: ProjectDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  return project
    ? { title: project.title, description: project.summary }
    : { title: "프로젝트를 찾을 수 없습니다", robots: { index: false } };
}

export default async function ProjectDetailPage({ params, searchParams }: ProjectDetailPageProps) {
  const [{ slug }, query, admin] = await Promise.all([params, searchParams, getAdminSession()]);
  const project = await getProjectBySlug(slug);
  if (!project) notFound();
  const filter = projectFilter(typeof query.type === "string" ? query.type : null);

  return (
    <PageShell className={`project-case-page project-case-page-${project.slug} ${styles.detailPage}`}>
      <div className={styles.detailWrap}>
        <div className={styles.detailNavigation}>
          <Link className={styles.back} href={filter ? `/projects?type=${filter}` : "/projects"} lang="en">← project list</Link>
          {admin && <AdminEditLink href={`/projects/manage/${encodeURIComponent(project.slug)}`} label="프로젝트 수정" />}
        </div>
        <ProjectDetailContent project={project} />
      </div>
    </PageShell>
  );
}
