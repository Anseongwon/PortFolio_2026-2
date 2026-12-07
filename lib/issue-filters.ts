import type { IssueCategory, IssueDifficulty, IssueStatus } from "@/types/issue";

export const ISSUE_PAGE_SIZE = 10;
export const ISSUE_QUERY_LIMIT = 100;
export const ISSUE_SUGGESTION_LIMIT = 2000;
export const ISSUE_BODY_LIMIT = 50000;
export const ISSUE_NICKNAME_LIMIT = 20;
export const ISSUE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const issueDifficulties = ["easy", "medium", "hard"] as const;

export const difficultyLabels: Record<IssueDifficulty, string> = {
  easy: "쉬움", medium: "보통", hard: "어려움",
};

export const categoryLabels: Record<IssueCategory, string> = {
  ui: "UI", data: "데이터 처리", server: "서버·배포", deployment: "서버·배포",
  auth: "인증·권한", design: "설계", collaboration: "협업",
};

export const issueCategoryOptions = ["ui", "data", "server", "auth", "design", "collaboration"] as const;
type IssueCategoryFilter = (typeof issueCategoryOptions)[number];

export const statusLabels: Record<IssueStatus, string> = {
  resolved: "해결", partial: "부분 해결", unresolved: "미해결",
};

export const issueSortOptions = {
  latest: "최신순", oldest: "오래된순", hardest: "난이도 높은순", easiest: "난이도 낮은순",
} as const;

export type IssueFilters = {
  q: string;
  difficulty: IssueDifficulty | "";
  project: string;
  category: IssueCategoryFilter | "";
  sort: keyof typeof issueSortOptions;
  page: number;
};

export const defaultIssueFilters: IssueFilters = {
  q: "", difficulty: "", project: "", category: "", sort: "latest", page: 1,
};

function allowed<T extends string>(values: readonly T[], input: string | null): T | undefined {
  return values.find((value) => value === input);
}

export function normalizeIssueQuery(value: string) {
  return value.trim().slice(0, ISSUE_QUERY_LIMIT).trimEnd();
}

export function isIssueSlug(value: string) {
  return value.length <= 80 && ISSUE_SLUG_PATTERN.test(value);
}

export function readIssueFilters(params: Pick<URLSearchParams, "get">): IssueFilters {
  const project = params.get("project") ?? "";
  const category = params.get("category");
  const rawPage = params.get("page") ?? "";
  const page = /^[1-9]\d*$/.test(rawPage) ? Number(rawPage) : 1;

  return {
    q: normalizeIssueQuery(params.get("q") ?? ""),
    difficulty: allowed(issueDifficulties, params.get("difficulty")) ?? "",
    project: isIssueSlug(project) ? project : "",
    category: allowed(issueCategoryOptions, category === "deployment" ? "server" : category) ?? "",
    sort: allowed(Object.keys(issueSortOptions) as IssueFilters["sort"][], params.get("sort")) ?? "latest",
    page: Number.isSafeInteger(page) ? page : 1,
  };
}

export function issueQueryString(filters: IssueFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.difficulty) params.set("difficulty", filters.difficulty);
  if (filters.project) params.set("project", filters.project);
  if (filters.category) params.set("category", filters.category);
  if (filters.sort !== "latest") params.set("sort", filters.sort);
  if (filters.page > 1) params.set("page", String(filters.page));
  return params.toString();
}

export function issuesHref(filters: IssueFilters, path = "/issues") {
  const query = issueQueryString(filters);
  return query ? `${path}?${query}` : path;
}

export function hasIssueFilters(filters: IssueFilters) {
  return Boolean(filters.q || filters.difficulty || filters.project || filters.category);
}

export function escapeIssueSearch(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function issueExternalUrl(value: string) {
  if (!/^https?:\/\//i.test(value) || /[\s\\]/.test(value)) return "";
  try {
    const url = new URL(value);
    return !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

export function formatIssueDate(value: string | Date) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "" : new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium", timeZone: "Asia/Seoul",
  }).format(date);
}
