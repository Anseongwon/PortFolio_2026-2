import Link from "next/link";
import { notFound } from "next/navigation";

import { IssueBadges, IssueTags } from "@/components/issues/IssueCard";
import IssueComments from "@/components/issues/IssueComments";
import IssueMarkdown from "@/components/issues/IssueMarkdown";
import { AdminEditLink } from "@/components/layout/AdminListActions";
import PageShell from "@/components/layout/PageShell";
import { getAdminSession } from "@/lib/admin-auth";
import { getIssueBody } from "@/lib/issue-body";
import { formatIssueDate, issueExternalUrl, issueQueryString, issuesHref, readIssueFilters } from "@/lib/issue-filters";
import { getPublicIssue } from "@/lib/issues";
import { getProjectBySlug } from "@/lib/projects";
import styles from "../issues.module.css";

type IssuePageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function IssueDetailPage({ params, searchParams }: IssuePageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const filters = readIssueFilters({
    get(key) {
      const value = query[key];
      return (Array.isArray(value) ? value[0] : value) ?? null;
    },
  });
  const backHref = issuesHref(filters);
  const detail = await getPublicIssue(slug).then(
    (issue) => ({ issue }),
    () => null,
  );

  if (!detail) {
    return (
      <PageShell className={`issues-page ${styles.shell}`}>
        <div className={styles.content}>
          <Link className={styles.back} href={backHref} lang="en">← issue list</Link>
          <section className={`${styles.feedback} glass-frame glass-medium`}>
            <h1>개발 기록을 불러오지 못했습니다.</h1>
            <form action={`/issues/${encodeURIComponent(slug)}`} method="get">
              {Array.from(new URLSearchParams(issueQueryString(filters)), ([name, value]) => (
                <input key={name} name={name} type="hidden" value={value} />
              ))}
              <button type="submit">다시 시도</button>
            </form>
          </section>
        </div>
      </PageShell>
    );
  }

  const { issue } = detail;
  if (!issue) notFound();
  const [project, admin] = await Promise.all([
    issue.projectSlug ? getProjectBySlug(issue.projectSlug).catch(() => null) : null,
    getAdminSession(),
  ]);
  const body = getIssueBody(issue);
  const created = formatIssueDate(issue.createdAt);
  const updated = formatIssueDate(issue.updatedAt);
  const references = (issue.references ?? []).map(issueExternalUrl).filter(Boolean);

  return (
    <PageShell className={`issues-page ${styles.shell}`}>
      <div className={styles.content}>
        <div className={styles.detailLinks}>
          <Link className={styles.back} href={backHref} lang="en">← issue list</Link>
          {admin && <AdminEditLink href={`/admin/issues/${issue.slug}/edit`} label="이슈 수정" />}
        </div>
        <article className={`${styles.detail} glass-edge glass-medium radius-panel`} id="overview">
          <header>
            <h1>{issue.title}</h1>
            <p className={styles.rowMeta}>
              {project && <Link href={`/projects/${project.slug}`}>{project.title}</Link>}
              <IssueBadges issue={issue} />
              {created && <time dateTime={new Date(issue.createdAt).toISOString()}>작성 {created}</time>}
              {updated && new Date(issue.updatedAt).getTime() !== new Date(issue.createdAt).getTime() &&
                <time dateTime={new Date(issue.updatedAt).toISOString()}>수정 {updated}</time>}
            </p>
            <IssueTags issue={issue} />
          </header>
          <IssueMarkdown body={body} />
          {references.length > 0 && <section aria-labelledby="issue-references">
            <h2 id="issue-references">참고 링크</h2>
            <ul>{references.map((url) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{url}</a></li>)}</ul>
          </section>}
          <IssueComments slug={slug} />
        </article>
      </div>
    </PageShell>
  );
}
