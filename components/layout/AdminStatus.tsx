"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";

type Session = { expiresAt: number } | null;
const Context = createContext({
  session: undefined as Session | undefined,
  refresh: () => {},
  invalidate: () => {},
});

export function useAdminStatus() {
  return useContext(Context);
}

export default function AdminStatus({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [session, setSession] = useState<Session>();
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    void (async () => {
      try {
        const response = await fetch("/api/admin/session", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json() as { session: Session };
        if (!controller.signal.aborted) setSession(data.session);
      } catch {
        if (!controller.signal.aborted) setSession(null);
      }
    })();
  }, []);

  const invalidate = useCallback(() => {
    request.current?.abort();
    setSession(null);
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
    if (!session) return;
    const expiry = window.setTimeout(refresh, Math.max(0, session.expiresAt - Date.now()) + 50);
    const poll = window.setInterval(refresh, 30_000);
    return () => {
      window.clearTimeout(expiry);
      window.clearInterval(poll);
    };
  }, [refresh, session]);

  return <Context.Provider value={{ session, refresh, invalidate }}>{children}</Context.Provider>;
}
