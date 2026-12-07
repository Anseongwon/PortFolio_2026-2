import Link from "next/link";
import { redirect } from "next/navigation";

import { duplicateProject } from "@/app/projects/actions";
import PageShell from "@/components/layout/PageShell";
import ProjectEditor from "@/components/projects/editor/ProjectEditor";
import editor from "@/components/projects/editor/editor.module.css";
import { getAdminSession } from "@/lib/admin-auth";
import { getManagedProjects } from "@/lib/projects";
import styles from "../../projects.module.css";

export default async function NewProject({ searchParams }: {
  searchParams: Promise<{ source?: string; copy?: string }>;
}) {
  if (!await getAdminSession()) redirect("/admin/login");
  const query = await searchParams;
  const projects = await getManagedProjects().catch(() => []);
  const copying = Boolean(query.source || query.copy);
  const source = projects.find(({ slug }) => slug === query.source)?.slug ?? "";
  return (
    <PageShell className={`projects-page ${styles.listPage}`}>
      <header className={editor.pageHeading}>
        <Link className={`${styles.button} glass-control`} href="/projects" lang="en">← project list</Link>
        <h1 lang="en">New Project</h1>
        <nav aria-label="등록 방식" className={editor.segments}>
          <Link className="glass-control" aria-current={!copying ? "page" : undefined} href="/projects/manage/new">빈 양식</Link>
          <Link className="glass-control" aria-current={copying ? "page" : undefined} href="/projects/manage/new?copy=choose">기존 프로젝트 복제</Link>
        </nav>
      </header>
      {copying ? (
        <form action={duplicateProject} className={`${editor.copyForm} glass-frame glass-medium radius-panel`}>
          <label htmlFor="copy-source">복제할 프로젝트</label>
          <select id="copy-source" name="source" defaultValue={source} required>
            <option value="">프로젝트 선택</option>
            {projects.map(({ slug, title }) => <option value={slug} key={slug}>{title || "제목 없는 프로젝트"}</option>)}
          </select>
          <label><input name="images" type="checkbox" /> 이미지도 포함</label>
          <p>복사본은 비공개 초안으로 생성됩니다. 기간, 진행 상태, 외부 링크는 비워둡니다.</p>
          {query.copy === "failed" && <p role="alert">프로젝트를 복제하지 못했습니다. 다시 시도해주세요.</p>}
          <button className={styles.button} type="submit" disabled={!projects.length}>초안으로 복제</button>
        </form>
      ) : <ProjectEditor suggestions={[...new Set(projects.flatMap(({ techStack }) => techStack))]} />}
    </PageShell>
  );
}
