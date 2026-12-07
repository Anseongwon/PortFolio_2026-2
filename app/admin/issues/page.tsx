import Link from "next/link";
import { redirect } from "next/navigation";
import IssueDeleteButton from "@/components/issues/IssueDeleteButton";
import { getAdminSession } from "@/lib/admin-auth";
import { formatIssueDate, ISSUE_QUERY_LIMIT, normalizeIssueQuery, statusLabels } from "@/lib/issue-filters";
import { getManagedIssues } from "@/lib/issues";
import styles from "@/app/issues/issues.module.css";

export default async function ManageIssuesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!await getAdminSession()) redirect("/admin/login");
  const params = await searchParams;
  const query = (key: string) => typeof params[key] === "string" ? params[key] : "";
  const q = normalizeIssueQuery(query("q"));
  const visibility = query("visibility");
  const status = query("status");
  const requested = Number(query("page"));
  const result = await getManagedIssues(q, visibility, status, Number.isSafeInteger(requested) && requested > 0 ? requested : 1).catch(() => null);
  const href = (page: number) => `/admin/issues?${new URLSearchParams({ q, visibility, status, page: String(page) })}`;

  return (
    <>
      <Link className={`${styles.adminAction} glass-control`} href="/issues" lang="en">← issue list</Link>
      <form action="/admin/issues" method="get" aria-label="이슈 검색 및 필터" className={`${styles.issueForm} ${styles.manageFilters} glass-frame glass-medium radius-panel`}>
        <label>제목 검색 <input type="search" name="q" maxLength={ISSUE_QUERY_LIMIT} defaultValue={q} /></label>
        <label>공개 여부 <select name="visibility" defaultValue={visibility === "public" || visibility === "draft" ? visibility : ""}>
          <option value="">전체</option><option value="public">공개</option><option value="draft">초안</option>
        </select></label>
        <label>해결 상태 <select name="status" defaultValue={Object.hasOwn(statusLabels, status) ? status : ""}>
          <option value="">전체</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <button type="submit">검색</button>
      </form>
      {!result ? <p role="alert">이슈를 불러오지 못했습니다. <Link href={href(1)}>다시 시도</Link></p> : result.total === 0 ? (
        <p className={`${styles.feedback} glass-frame glass-medium`}>조건에 맞는 이슈가 없습니다.</p>
      ) : (
        <>
          <ul className={styles.list}>{result.issues.map((issue) => <li key={issue.slug} className={`${styles.card} glass-frame glass-medium radius-card`}>
            <div className={styles.cardText}>
              <h2>{issue.title || "제목 없는 이슈"}</h2>
              <p className={styles.rowMeta}><span>{issue.isPublic ? "공개" : "초안"}</span>
                {issue.status && <span>{statusLabels[issue.status]}</span>}{formatIssueDate(issue.updatedAt) && <span>{formatIssueDate(issue.updatedAt)}</span>}</p>
            </div>
            <div className={styles.adminLinks}>
              {issue.isPublic && <Link href={`/issues/${issue.slug}`}>공개 글 보기</Link>}
              <Link href={`/admin/issues/${issue.slug}/edit`} aria-label={`${issue.title || "제목 없는 이슈"} 수정`}>수정</Link>
              <IssueDeleteButton slug={issue.slug} title={issue.title || "제목 없는 이슈"} />
            </div>
          </li>)}</ul>
          {result.total > 20 && <nav className={styles.pagination} aria-label="관리 목록 페이지">
            {result.page > 1 && <Link href={href(result.page - 1)}>이전</Link>}
            <span>{result.page} / {Math.ceil(result.total / 20)}</span>
            {result.page * 20 < result.total && <Link href={href(result.page + 1)}>다음</Link>}
          </nav>}
        </>
      )}
    </>
  );
}
