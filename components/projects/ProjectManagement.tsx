"use client";

import Link from "next/link";
import { useState } from "react";
import styles from "@/app/projects/projects.module.css";
import { useAdminStatus } from "@/components/layout/AdminStatus";
import { projectTypeLabel } from "@/lib/project-labels";
import type { Project } from "@/types/project";
import ProjectCreateButton from "./ProjectCreateButton";
import ProjectImage from "./ProjectImage";

const visibility = [
  { key: "all", label: "전체" },
  { key: "published", label: "공개" },
  { key: "draft", label: "초안" },
] as const;
const shortDate = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeZone: "Asia/Seoul" });

export default function ProjectManagement({ projects }: { projects: Project[] | null }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof visibility)[number]["key"]>("all");
  const { session } = useAdminStatus();
  const term = query.trim().toLocaleLowerCase("ko");
  const matches = (project: Project) => {
    const state = project.isPublic === false ? "draft" : "published";
    return (filter === "all" || filter === state) && (project.title || "제목 없는 프로젝트").toLocaleLowerCase("ko").includes(term);
  };

  return (
    <>
      {session === null && (
        <p className={styles.expired} role="status">
          관리자 세션이 종료되었습니다. <a href="/admin/login">다시 로그인</a>해주세요.
        </p>
      )}
      <div hidden={session === null}>
        <div className={styles.managementTools}>
          <label>
            <span className="sr-only">프로젝트 이름 검색</span>
            <input type="search" placeholder="프로젝트 이름 검색" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <div className={styles.visibility} role="group" aria-label="공개 상태 필터">
            {visibility.map(({ key, label }) => (
              <button key={key} type="button" aria-pressed={filter === key} className={styles.button} onClick={() => setFilter(key)}>
                {label}
              </button>
            ))}
          </div>
          <ProjectCreateButton inManagement />
        </div>
        {!projects ? <p role="status" className={styles.empty}>프로젝트를 불러오지 못했습니다.</p> : <>
          {!projects.some(matches) && <p className={styles.empty} role="status">조건에 맞는 프로젝트가 없습니다.</p>}
          <ul className={styles.managementList} aria-label="관리 프로젝트">
            {projects.map((project) => (
              <li className="glass-frame glass-medium radius-card" key={project.slug} hidden={!matches(project)}>
                <ProjectImage alt="" src={project.thumbnail} className={styles.managementImage} sizes="90px" />
                <div className={styles.managementInfo}>
                  <strong>{project.title || "제목 없는 프로젝트"}</strong>
                  <span>{project.type ? projectTypeLabel[project.type] : "유형 미선택"}</span>
                </div>
                <span className={`${styles.publication} glass-control radius-pill`} data-draft={project.isPublic === false}>
                  {project.isPublic === false ? "초안" : "공개"}
                </span>
                <div className={styles.lastEdited}>
                  <span>최근 수정</span>
                  {project.updatedAt ? <time dateTime={project.updatedAt}>{shortDate.format(new Date(project.updatedAt))}</time> : <span>기록 없음</span>}
                </div>
                <div className={styles.visibility}>
                  <ProjectCreateButton project={project} inManagement />
                  <Link aria-label={`${project.title || "제목 없는 프로젝트"} 복제`} className={`${styles.button} glass-control`} href={`/projects/manage/new?source=${encodeURIComponent(project.slug)}`}>복제</Link>
                </div>
              </li>
            ))}
          </ul>
        </>}
      </div>
    </>
  );
}
