"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import styles from "@/app/issues/issues.module.css";

export default function IssueDeleteButton({ slug, title }: { slug: string; title: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState("");

  function remove() {
    if (!window.confirm(`‘${title}’ 이슈를 삭제할까요? 공개 목록과 관리 목록에서 사라집니다.`)) return;
    setError("");
    startTransition(async () => {
      try {
        const response = await fetch("/api/issues/editor", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug }),
        });
        if (!response.ok) {
          const result = await response.json();
          setError(result.message ?? "이슈를 삭제하지 못했습니다.");
          return;
        }
        setDeleted(true);
        router.refresh();
      } catch {
        setError("이슈를 삭제하지 못했습니다. 잠시 후 다시 시도해주세요.");
      }
    });
  }

  return (
    <>
      <button type="button" className={styles.deleteIssue} aria-label={`${title} 삭제`} disabled={pending || deleted} onClick={remove}>
        {deleted ? "삭제됨" : pending ? "삭제 중…" : "삭제"}
      </button>
      {error && <small role="alert" className={styles.fieldError}>{error}</small>}
    </>
  );
}
