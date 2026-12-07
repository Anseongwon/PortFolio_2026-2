"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";

type Session = { expiresAt: number } | null;
type Status = { session: Session; unreadGuestbookCount: number | null };
const signedOut: Status = { session: null, unreadGuestbookCount: null };
const Context = createContext({
  session: undefined as Session | undefined,
  unreadGuestbookCount: null as number | null,
  refresh: () => {},
  invalidate: () => {},
});

export function useAdminStatus() {
  return useContext(Context);
}

export default function AdminStatus({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [status, setStatus] = useState<Status>();
  const expiresAt = status?.session?.expiresAt;
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    void (async () => {
      try {
        const response = await fetch("/api/admin/session", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json() as Status;
        if (!controller.signal.aborted) setStatus(data);
      } catch {
        if (!controller.signal.aborted) setStatus(signedOut);
      }
    })();
  }, []);

  const invalidate = useCallback(() => {
    request.current?.abort();
    setStatus(signedOut);
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      request.current?.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [pathname, refresh]);

  useEffect(() => {
    if (!expiresAt) return;
    const expiry = window.setTimeout(refresh, Math.max(0, expiresAt - Date.now()) + 50);
    const poll = window.setInterval(refresh, 30_000);
    return () => {
      window.clearTimeout(expiry);
      window.clearInterval(poll);
    };
  }, [refresh, expiresAt]);

  return (
    <Context.Provider value={{
      session: status?.session,
      unreadGuestbookCount: status?.session ? status.unreadGuestbookCount : null,
      refresh,
      invalidate,
    }}>
      {children}
    </Context.Provider>
  );
}
