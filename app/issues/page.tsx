import { Suspense } from 'react'

import IssuesExplorer from '@/components/issues/IssuesExplorer'
import IssueSkeleton from '@/components/issues/IssueSkeleton'
import AdminListActions from '@/components/layout/AdminListActions'
import PageHeading from '@/components/layout/PageHeading'
import PageShell from '@/components/layout/PageShell'
import { getProjects } from '@/lib/projects'
import { getAdminSession } from '@/lib/admin-auth'
import styles from './issues.module.css'

export const dynamic = 'force-dynamic'

async function IssueList({ admin }: { admin: boolean }) {
  const projects = await getProjects().catch(() => [])
  return (
    <IssuesExplorer
      projects={projects.map(({ slug, title }) => ({ slug, title }))}
      admin={admin}
    />
  )
}

export default async function IssuesPage() {
  const admin = Boolean(await getAdminSession())
  return (
    <PageShell className={`issues-page ${styles.shell} ${styles.listShell}`}>
      <div className={styles.content}>
        <PageHeading
          description="개발 중 겪은 문제와 해결과정"
          title="Dev Issues"
        />
        {admin && (
          <AdminListActions manageHref="/admin/issues" addLabel="이슈 추가" manageLabel="이슈 관리" />
        )}
        <Suspense fallback={<IssueSkeleton />}>
          <IssueList admin={admin} />
        </Suspense>
      </div>
    </PageShell>
  )
}
