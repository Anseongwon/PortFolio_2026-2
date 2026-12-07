import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import IssueEditor from "@/components/issues/IssueEditor";
import { getAdminSession } from "@/lib/admin-auth";
import { getIssueBody } from "@/lib/issue-body";
import { splitIssueSections } from "@/lib/issue-markdown";
import { getManagedIssue } from "@/lib/issues";
import { getManagedProjects } from "@/lib/projects";
import styles from "@/app/issues/issues.module.css";

export default async function EditIssuePage({ params }: { params: Promise<{ slug: string }> }) {
  if (!await getAdminSession()) redirect("/admin/login");
  const { slug } = await params;
  const result = await getManagedIssue(slug).then((issue) => ({ issue }), () => null);
  if (!result) return <p role="alert">이슈를 불러오지 못했습니다. <a href={`/admin/issues/${encodeURIComponent(slug)}/edit`}>다시 시도</a></p>;
  if (!result.issue) notFound();
  const { issue } = result;
  const body = getIssueBody(issue);
  const projects = await getManagedProjects().catch(() => []);
  return (
    <>
      <Link className={`${styles.adminAction} glass-control`} href="/admin/issues" lang="en">← Manage Issues</Link>
      <IssueEditor slug={issue.slug} published={issue.isPublic} initialSections={splitIssueSections(body)}
        projects={projects.map(({ slug, title }) => ({ slug, title: title || "제목 없는 프로젝트" }))}
        initial={{
          title: issue.title ?? "", difficulty: issue.difficulty ?? "", status: issue.status ?? "", body,
          projectSlug: issue.projectSlug ?? "", category: issue.category ?? "", tags: (issue.techTags ?? []).join(", "),
          references: (issue.references ?? []).join("\n"),
        }}
      />
    </>
  );
}
