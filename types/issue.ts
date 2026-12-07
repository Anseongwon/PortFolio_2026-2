export type IssueCategory =
  | "ui" | "data" | "server" | "deployment" | "auth" | "design" | "collaboration";

export type IssueDifficulty = "easy" | "medium" | "hard";
export type IssueStatus = "resolved" | "partial" | "unresolved";

export type Issue = {
  issueNumber: string;
  slug: string;
  title: string;
  summary: string;
  projectSlug: string;
  category?: IssueCategory;
  difficulty?: IssueDifficulty;
  status?: IssueStatus;
};

export type IssueListItem = Issue & {
  techTags: string[];
};

export type IssueRow = Pick<Issue, "slug" | "title" | "projectSlug" | "difficulty" | "status"> & {
  createdAt: string;
  commentCount: number;
};

export type IssueDetail = IssueListItem & {
  body?: string;
  references?: string[];
  imageRefs?: string[];
  symptoms: string;
  cause: string;
  attempts: string;
  resolution: string;
  outcome: string;
  isPublic: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type IssueListResult = {
  items: IssueRow[];
  total: number;
  page: number;
  hasPublishedIssues: boolean;
};

export type IssueReview = "unverified" | "reviewed" | "applied";
export type IssueComment = {
  id: string;
  nickname: string;
  content: string;
  reference?: string;
  hidden: boolean;
  review: IssueReview;
  createdAt: string;
  reply?: { content: string; createdAt: string };
};

export type IssueCommentPage = { items: IssueComment[]; total: number; next: string | null };
