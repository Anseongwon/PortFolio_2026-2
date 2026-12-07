import Link from "next/link";
import { redirect } from "next/navigation";

import PageShell from "@/components/layout/PageShell";
import ProjectEditor from "@/components/projects/editor/ProjectEditor";
import editor from "@/components/projects/editor/editor.module.css";
import { getAdminSession } from "@/lib/admin-auth";
import { projectSlugPattern } from "@/lib/project-fields";
import { getManagedProjectBySlug, getManagedProjects } from "@/lib/projects";
import styles from "../../projects.module.css";

export default async function EditProject({ params }: { params: Promise<{ slug: string }> }) {
  if (!await getAdminSession()) redirect("/admin/login");
  const { slug } = await params;
  const result = slug.length <= 80 && projectSlugPattern.test(slug)
    ? await getManagedProjectBySlug(slug).then((project) => ({ project }), () => null)
    : { project: null };
  const projects = result?.project ? await getManagedProjects().catch(() => []) : [];

  return (
    <PageShell className={`projects-page ${styles.listPage}`}>
      <header className={editor.pageHeading}>
        <Link href="/projects/manage">← 프로젝트 관리</Link>
        <h1>프로젝트 수정</h1>
      </header>
      {result?.project ? (
        <ProjectEditor key={slug} project={result.project} suggestions={[...new Set(projects.flatMap(({ techStack }) => techStack))]} />
      ) : (
        <div className={`${editor.copyForm} glass-frame glass-medium radius-panel`}>
          <p role="alert">{result ? "프로젝트를 찾을 수 없습니다." : "저장된 프로젝트를 불러오지 못했습니다."}</p>
          {!result && <form method="get"><button className={styles.button} type="submit">다시 시도</button></form>}
        </div>
      )}
    </PageShell>
  );
}
