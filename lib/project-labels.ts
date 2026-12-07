import type { Project } from "@/types/project";

export const projectTypeLabel: Record<NonNullable<Project["type"]>, string> = {
  team: "팀 프로젝트",
  personal: "개인 프로젝트",
};

export const projectStatusLabel: Record<NonNullable<Project["status"]>, string> = {
  completed: "완료",
  "in-progress": "진행 중",
  maintenance: "유지보수",
};
