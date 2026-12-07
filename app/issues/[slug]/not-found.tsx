import Link from "next/link";

import PageShell from "@/components/layout/PageShell";
import styles from "../issues.module.css";

export default function IssueNotFound() {
  return (
    <PageShell className={`issues-page ${styles.shell}`}>
      <div className={styles.content}>
        <section className={`${styles.feedback} glass-frame glass-medium`}>
          <h1>개발 기록을 찾을 수 없습니다.</h1>
          <Link className={styles.back} href="/issues">개발 기록 목록으로 돌아가기</Link>
        </section>
      </div>
    </PageShell>
  );
}
