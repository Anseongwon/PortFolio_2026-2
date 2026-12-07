"use client";

import Link from "next/link";
import styles from "@/app/projects/projects.module.css";
import { AdminAddLink } from "@/components/layout/AdminListActions";
import { useAdminStatus } from "@/components/layout/AdminStatus";
import type { Project } from "@/types/project";

export default function ProjectCreateButton({ project, inManagement = false }: { project?: Project; inManagement?: boolean }) {
  const { session } = useAdminStatus();
  if (session === null) return null;
  if (!project) return <AdminAddLink href="/projects/manage/new" label="새 프로젝트 추가" />;
  return (
    <Link
      aria-label={inManagement ? `${project.title || "제목 없는 프로젝트"} 수정` : undefined}
      className={`${styles.button} glass-control`}
      href={`/projects/manage/${encodeURIComponent(project.slug)}`}
    >
      {inManagement ? "수정" : "프로젝트 수정"}
    </Link>
  );
}
