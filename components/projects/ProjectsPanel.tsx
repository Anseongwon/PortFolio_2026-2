"use client";

import { useSearchParams } from "next/navigation";

import styles from "@/app/projects/projects.module.css";
import { projectFilter } from "@/lib/project-fields";
import type { Project } from "@/types/project";
import ProjectCard from "./ProjectCard";

export type ProjectCardData = Pick<Project, "slug" | "title" | "summary" | "type" | "techStack" | "thumbnail">;

const options = [
  { value: "", label: "전체" },
  { value: "personal", label: "개인" },
  { value: "team", label: "팀" },
] as const;

export default function ProjectsPanel({ projects }: { projects: ProjectCardData[] }) {
  const params = useSearchParams();
  const type = projectFilter(params.get("type"));
  const visible = type ? projects.filter((project) => project.type === type) : projects;

  function selectType(next: string) {
    const query = new URLSearchParams(window.location.search);
    if (next) query.set("type", next);
    else query.delete("type");
    const href = query.size ? `/projects?${query}` : "/projects";
    if (href !== window.location.pathname + window.location.search) window.history.pushState(null, "", href);
  }

  return (
    <>
      <div className={styles.filters} role="group" aria-label="프로젝트 유형">
        {options.map(({ value, label }) => (
          <button key={label} type="button" aria-pressed={type === value} onClick={() => selectType(value)}>
            {label}
          </button>
        ))}
      </div>
      {!visible.length ? <p className={styles.empty} role="status">해당 유형의 프로젝트가 없습니다.</p> : (
        <ul className={styles.grid} aria-label="프로젝트 목록">
          {visible.map((project) => (
            <li key={project.slug}>
              <ProjectCard project={project} filter={type} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
