"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAdminStatus } from "./AdminStatus";
import styles from "./admin-toggle.module.css";

const label = "관리자모드 전환";

export default function AdminToggle() {
  const { session, invalidate } = useAdminStatus();
  const router = useRouter();
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [position, setPosition] = useState<{ x: number; y: number; pointer: number }>();
  const [signingOut, setSigningOut] = useState(false);

  function hide() {
    window.clearTimeout(timer.current);
    setPosition(undefined);
  }

  function show() {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const rect = button.current?.getBoundingClientRect();
      if (!rect) return;
      const center = rect.left + rect.width / 2;
      const x = Math.min(Math.max(center, 80), window.innerWidth - 80);
      setPosition({ x, y: rect.bottom + 9, pointer: center - x });
    }, 300);
  }

  async function toggleAdmin() {
    hide();
    const { pathname, search, hash } = window.location;
    if (!session) {
      const query = new URLSearchParams({ returnTo: pathname + search + hash });
      router.push(`/admin/login?${query}`);
      return;
    }

    if (!window.confirm("로그아웃하시겠습니까?")) return;
    setSigningOut(true);
    try {
      const response = await fetch("/api/admin/session", { method: "DELETE" });
      if (!response.ok) throw new Error();
      invalidate();
      if (pathname === "/projects/manage" || pathname.startsWith("/projects/manage/")) {
        router.replace("/projects");
      } else if (pathname === "/admin/issues" || pathname.startsWith("/admin/issues/")) {
        router.replace("/issues");
      } else {
        router.refresh();
      }
    } catch {
      window.alert("로그아웃을 완료하지 못했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setSigningOut(false);
    }
  }

  useEffect(() => {
    function dismiss(event: Event) {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      window.clearTimeout(timer.current);
      setPosition(undefined);
    }
    window.addEventListener("keydown", dismiss);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, { passive: true });
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss);
    };
  }, []);

  return (
    <>
      <button
        aria-label={label}
        aria-describedby={position ? id : undefined}
        className={styles.toggle}
        data-active={Boolean(session)}
        disabled={signingOut}
        onClick={() => void toggleAdmin()}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) show(); }}
        onBlur={hide}
        ref={button}
        type="button"
      >
        <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Z" />
          <path d="m9.5 12 1.7 1.7 3.3-3.5" />
        </svg>
        {session && <span className={styles.dot} aria-hidden="true" />}
      </button>
      {position && createPortal(
        <span className={`${styles.tooltip} glass-edge glass-subtle radius-control`} id={id} role="tooltip" style={{ left: position.x, top: position.y }}>
          <span className={styles.tip} style={{ marginLeft: position.pointer }} aria-hidden="true" />
          {label}
        </span>,
        document.body,
      )}
    </>
  );
}
