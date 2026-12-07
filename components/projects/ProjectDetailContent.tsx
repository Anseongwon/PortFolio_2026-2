import styles from "@/app/projects/projects.module.css";
import { projectStatusLabel, projectTypeLabel } from "@/lib/project-labels";
import type { Project } from "@/types/project";
import ProjectContents, { type ProjectSectionLink } from "./ProjectContents";
import ProjectGallery from "./ProjectGallery";
import ProjectImage from "./ProjectImage";

function projectImages(project: Project) {
  const images = new Map<string, NonNullable<Project["gallery"]>[number]>();
  const thumbs = [
    { src: project.includeThumbnailInGallery !== false ? project.thumbnail : undefined, title: "대표 화면" },
    { src: project.lightThumbnail, title: "라이트 모드 화면" },
  ];
  for (const { src, title } of thumbs) {
    if (src && !images.has(src)) images.set(src, { src, title, alt: `${project.title} ${title}` });
  }
  for (const image of project.gallery ?? []) {
    if (image.src === project.thumbnail && project.includeThumbnailInGallery === false) continue;
    if (!images.has(image.src) || image.title || image.alt) images.set(image.src, image);
  }
  return [...images.values()];
}

export default function ProjectDetailContent({ project, preview = false }: { project: Project; preview?: boolean }) {
  const features = (project.featureItems ?? project.features.map((name) => ({
    name, description: project.featureDetails && Object.hasOwn(project.featureDetails, name) ? project.featureDetails[name] : undefined,
  }))).filter(({ name }) => name);
  const period = project.endedAt ? [project.startedAt, project.endedAt].filter(Boolean).join(" – ") : project.period || project.startedAt;
  const overview = project.overview && project.overview !== project.summary ? project.overview : undefined;
  const images = projectImages(project);
  const conditions: Array<ProjectSectionLink & { visible: boolean }> = [
    { id: "introduction", label: "프로젝트 소개", visible: Boolean(overview) },
    { id: "gallery", label: "주요 화면", visible: images.length > 0 },
    { id: "features", label: "주요 기능", visible: features.length > 0 },
    { id: "contribution", label: "내 기여", visible: Boolean(project.role) },
    { id: "tech-stack", label: "사용 기술", visible: Boolean(project.techStack.length || project.architecture || project.architectureImage) },
    { id: "learnings", label: "배운 점", visible: Boolean(project.learnings) },
  ];
  const sections = conditions.filter(({ visible }) => visible);
  const hasTechnology = sections.some(({ id }) => id === "tech-stack");
  const metadata = [
    { label: "개발 기간", value: period },
    { label: "진행 상태", value: project.status && projectStatusLabel[project.status] },
    { label: "학습 주제", value: project.learningTopic },
  ].filter(({ value }) => value);

  const sectionId = (id: string) => preview ? `preview-${id}` : id;
  function externalLink(href: string, label: string) {
    return preview ? <span aria-disabled="true">{label}</span> : <a href={href} rel="noreferrer" target="_blank">{label} ↗</a>;
  }

  return (
    <div className={`${styles.detailGrid} ${sections.length ? styles.withContents : ""}`}>
      {preview ? (sections.length > 0 && <nav className={styles.contents} aria-label="미리보기 목차">
        <ul>{sections.map(({ id, label }) => <li key={id}><span>{label}</span></li>)}</ul>
      </nav>) : <ProjectContents sections={sections} />}
      <article className={`${styles.article} glass-edge glass-medium radius-panel`}>
        <header id={sectionId("overview")} className={styles.detailHeader}>
          <div className={styles.detailTitle}>
            <h1>{project.title || "프로젝트 이름"}</h1>
            {project.type && <span className={`${styles.badge} glass-control radius-pill`}>{projectTypeLabel[project.type]}</span>}
          </div>
          {project.summary && <p className={styles.detailSummary}>{project.summary}</p>}
          {(project.githubUrl || project.demoUrl) && (
            <div className={styles.externalLinks}>
              {project.githubUrl && externalLink(project.githubUrl, "GitHub")}
              {project.demoUrl && externalLink(project.demoUrl, "사이트 보기")}
            </div>
          )}
          {metadata.length > 0 && (
            <dl className={styles.detailsMeta}>
              {metadata.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
        </header>
    
        {overview && <section id={sectionId("introduction")}><h2>프로젝트 소개</h2><p>{overview}</p></section>}
        {images.length > 0 && <section id={sectionId("gallery")}><h2>주요 화면</h2><ProjectGallery images={images} preview={preview} /></section>}
        {features.length > 0 && (
          <section id={sectionId("features")}>
            <h2>주요 기능</h2>
            <ul className={styles.features}>
              {features.map(({ name, description }, index) => <li key={index}>{name}{description && <p>{description}</p>}</li>)}
            </ul>
          </section>
        )}
        {project.role && <section id={sectionId("contribution")}><h2>내 기여</h2><p>{project.role}</p></section>}
        {hasTechnology && (
          <section id={sectionId("tech-stack")}>
            <h2>사용 기술</h2>
            {project.techStack.length > 0 && (
              <ul className={styles.tags} aria-label="기술 스택">
                {project.techStack.map((technology, index) => <li className="glass-control radius-pill" key={`${technology}-${index}`}>{technology}</li>)}
              </ul>
            )}
            {project.architecture && <p>{project.architecture}</p>}
            {project.architectureImage && (
              <ProjectImage alt={`${project.title} 기술 구조`} className={styles.galleryImage} src={project.architectureImage} sizes="(max-width: 760px) 94vw, 890px" />
            )}
          </section>
        )}
        {project.learnings && <section id={sectionId("learnings")}><h2>배운 점</h2><p>{project.learnings}</p></section>}
      </article>
    </div>
  );
}
