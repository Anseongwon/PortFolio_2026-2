import Link from "next/link";

import styles from "@/app/issues/issues.module.css";
import { categoryLabels, difficultyLabels, formatIssueDate, statusLabels } from "@/lib/issue-filters";
import type { IssueListItem, IssueRow } from "@/types/issue";

export function IssueBadges({ issue }: { issue: Pick<IssueListItem, "difficulty" | "status"> }) {
  return (
    <>
      {issue.difficulty && <span className={`${styles.badge} glass-control radius-pill`} data-difficulty={issue.difficulty}>{difficultyLabels[issue.difficulty]}</span>}
      {issue.status && <span className={styles.status} data-status={issue.status}>{statusLabels[issue.status]}</span>}
    </>
  );
}

export function IssueTags({ issue }: { issue: Pick<IssueListItem, "category" | "techTags"> }) {
  if (!issue.category && !issue.techTags?.length) return null;
  return (
    <ul aria-label="문제 유형과 사용 기술" className={styles.tags}>
      {issue.category && <li className="glass-control radius-pill">{categoryLabels[issue.category]}</li>}
      {(issue.techTags ?? []).map((tag, index) => <li className="glass-control radius-pill" key={`${tag}-${index}`}>{tag}</li>)}
    </ul>
  );
}

export default function IssueCard({ issue, projectTitle, href, admin }: {
  issue: IssueRow;
  projectTitle: string;
  href: string;
  admin: boolean;
}) {
  return (
    <article className={`${styles.card} glass-edge glass-medium radius-card`}>
      <div className={styles.cardText}>
        <h2><Link className={styles.cardLink} href={href} prefetch={false}>{issue.title}</Link></h2>
        <p className={styles.rowMeta}>
          {projectTitle && <span>{projectTitle}</span>}
          <IssueBadges issue={issue} />
          {formatIssueDate(issue.createdAt) && <time dateTime={issue.createdAt}>{formatIssueDate(issue.createdAt)}</time>}
          <span>조언 {issue.commentCount}개</span>
        </p>
      </div>
      {admin && <Link className={styles.editLink} href={`/admin/issues/${issue.slug}/edit`} aria-label={`${issue.title} 수정`}>수정</Link>}
    </article>
  );
}
