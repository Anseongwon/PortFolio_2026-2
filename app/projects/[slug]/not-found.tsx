import Link from "next/link";

import PageHeading from "@/components/layout/PageHeading";
import PageShell from "@/components/layout/PageShell";

export default function ProjectNotFound() {
  return (
    <PageShell className="projects-page">
      <PageHeading
        description="주소를 확인하거나 프로젝트 목록에서 다른 작업을 찾아보세요."
        title="프로젝트를 찾을 수 없습니다"
      />
      <Link className="project-preview-detail-link" href="/projects">
        프로젝트 목록으로 돌아가기
      </Link>
    </PageShell>
  );
}
