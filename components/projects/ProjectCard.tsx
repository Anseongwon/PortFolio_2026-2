import Link from "next/link";
import { useId } from "react";

import styles from "@/app/projects/projects.module.css";
import { projectTypeLabel } from "@/lib/project-labels";
import type { ProjectCardData } from "./ProjectsPanel";
import ProjectImage from "./ProjectImage";

export default function ProjectCard({ project, filter = "", preview = false }: { project: ProjectCardData; filter?: string; preview?: boolean }) {
  const titleId = useId();
  const tags = project.techStack.slice(0, 5);
  const extra = project.techStack.length - tags.length;
  const href = {
    pathname: `/projects/${encodeURIComponent(project.slug)}`,
    ...(filter ? { query: { type: filter } } : {}),
  };
  const content = (
    <>
      <ProjectImage alt="" className={styles.cardImage} sizes="(max-width: 700px) 94vw, (max-width: 1150px) 47vw, 540px" src={project.thumbnail} />
      <div className={styles.cardCopy}>
        <div className={styles.cardTop}>
          {project.type ? <span className={`${styles.badge} glass-control radius-pill`}>{projectTypeLabel[project.type]}</span> : <span />}
          <span aria-hidden="true" className={styles.cardArrow}>↗</span>
        </div>
        <h2 id={titleId}>{project.title || "프로젝트 이름"}</h2>
        {project.summary && <p>{project.summary}</p>}
        {tags.length > 0 && (
          <ul className={styles.tags} aria-label="사용 기술">
            {tags.map((tag, index) => <li className="glass-control radius-pill" key={`${tag}-${index}`}>{tag}</li>)}
            {extra > 0 && <li className="glass-control radius-pill"><span aria-hidden="true">+{extra}</span><span className="sr-only">그 외 기술 {extra}개</span></li>}
          </ul>
        )}
      </div>
    </>
  );
  return preview
    ? <article aria-labelledby={titleId} className={`${styles.card} glass-edge glass-medium radius-card`}>{content}</article>
    : <Link aria-labelledby={titleId} className={`${styles.card} glass-edge glass-medium radius-card`} href={href}>{content}</Link>;
}
