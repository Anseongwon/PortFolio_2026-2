import Link from "next/link";
import { redirect } from "next/navigation";

import { loginAdmin } from "@/app/admin/actions";
import styles from "@/app/projects/projects.module.css";
import PageHeading from "@/components/layout/PageHeading";
import PageShell from "@/components/layout/PageShell";
import { getAdminSession, requiresAdminUsername } from "@/lib/admin-auth";
import { getAdminReturnPath } from "@/lib/admin-return-path";

const messages = {
  denied: "로그인 정보를 확인해주세요.",
  limited: "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해주세요.",
  unavailable: "지금은 로그인할 수 없습니다. 잠시 후 다시 시도해주세요.",
} as const;

export default async function AdminLoginPage({ searchParams }: {
  searchParams: Promise<{ access?: string; returnTo?: string | string[] }>;
}) {
  const [session, { access, returnTo }] = await Promise.all([getAdminSession(), searchParams]);
  const returnPath = getAdminReturnPath(returnTo);
  if (session) redirect(returnPath);
  const error = Object.entries(messages).find(([key]) => key === access)?.[1];
  return (
    <PageShell className={`projects-page ${styles.listPage}`}>
      <PageHeading title="관리자 로그인" description="포트폴리오를 관리하려면 로그인해주세요." />
      <div className={styles.management}>
        <Link className={styles.back} href="/">← 사이트 보기</Link>
        <form className={styles.adminForm} action={loginAdmin}>
          <input name="returnTo" type="hidden" value={returnPath} />
          {requiresAdminUsername() && <>
            <label htmlFor="admin-username">관리자 계정</label>
            <input autoComplete="username" id="admin-username" maxLength={160} name="username" required />
          </>}
          <label htmlFor="admin-key">관리자 비밀번호</label>
          <input autoComplete="current-password" id="admin-key" maxLength={1024} name="key" required type="password" />
          {error && <p role="alert">{error}</p>}
          <button className={styles.button} type="submit">로그인</button>
        </form>
      </div>
    </PageShell>
  );
}
