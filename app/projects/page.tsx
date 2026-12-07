import AdminListActions from '@/components/layout/AdminListActions'
import PageHeading from '@/components/layout/PageHeading'
import PageShell from '@/components/layout/PageShell'
import ProjectsPanel from '@/components/projects/ProjectsPanel'
import { getAdminSession } from '@/lib/admin-auth'
import { getProjects } from '@/lib/projects'
import styles from './projects.module.css'

export default async function ProjectsPage() {
  const [projects, admin] = await Promise.all([
    getProjects().catch(() => null),
    getAdminSession(),
  ])
  return (
    <PageShell className={`projects-page ${styles.listPage}`}>
      <div className={styles.heading}>
        <PageHeading description="지금까지 진행한 프로젝트" title="Projects" />
        {admin && (
          <AdminListActions manageHref="/projects/manage" addLabel="새 프로젝트 추가" manageLabel="프로젝트 관리" />
        )}
      </div>
      {projects ? <ProjectsPanel projects={projects.map(({ slug, title, summary, type, techStack, thumbnail }) => (
        { slug, title, summary, type, techStack, thumbnail }
      ))} /> : <p className={styles.empty} role="status">프로젝트를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</p>}
    </PageShell>
  )
}
