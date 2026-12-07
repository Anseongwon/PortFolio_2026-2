"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { homeIntroRipple, homeIntroStorageKey } from "./home-intro-state";
import styles from "./home-intro.module.css";

const impactAt = 500;
const expansionEnd = impactAt + 1220;
const duration = expansionEnd + 560;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export default function HomeIntro() {
  const pathname = usePathname();
  const layer = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const finish = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    const surface = layer.current;
    const root = document.documentElement;
    if (!surface || pathname !== "/") return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");

    function play(force = false) {
      if (!surface || finish.current || motion.matches || document.hidden) {
        if (root.dataset.homeIntro === "pending") delete root.dataset.homeIntro;
        return;
      }
      const pending = root.dataset.homeIntro === "pending";
      if (!pending && !force) {
        try {
          if (sessionStorage.getItem(homeIntroStorageKey)) return;
          sessionStorage.setItem(homeIntroStorageKey, "1");
        } catch {
          return;
        }
      }

      const areas = [...document.querySelectorAll<HTMLElement>(".site-header, .site-content, .site-footer")]
        .filter((area) => !area.inert);
      const previousFocus = document.activeElement;
      let frame = 0;
      let timeout = 0;
      let coverage = 0;
      let feather = 16;
      const start = performance.now();

      function measure() {
        if (!surface) return;
        const { width, height } = surface.getBoundingClientRect();
        feather = Math.min(26, Math.max(13, Math.min(width, height) * 0.03));
        coverage = Math.hypot(width / 2, height / 2) + feather + 4;
        surface.style.setProperty("--intro-feather", `${feather}px`);
      }

      function stop() {
        finish.current = undefined;
        const restoreFocus = document.activeElement === skip.current;
        cancelAnimationFrame(frame);
        window.clearTimeout(timeout);
        homeIntroRipple.strength = 0;
        homeIntroRipple.radius = 0;
        delete root.dataset.homeIntro;
        surface?.removeAttribute("style");
        areas.forEach((area) => { area.inert = false; });
        document.removeEventListener("keydown", onKey);
        document.removeEventListener("visibilitychange", stop);
        window.removeEventListener("resize", measure);
        motion.removeEventListener("change", stop);
        if (restoreFocus && previousFocus instanceof HTMLElement && previousFocus.isConnected &&
            !previousFocus.closest(".home-page input, .home-page textarea")) {
          previousFocus.focus({ preventScroll: true });
        }
      }

      function onKey(event: KeyboardEvent) {
        if (event.key !== "Escape") return;
        event.preventDefault();
        stop();
      }

      function paint(now: number) {
        if (!surface || document.hidden || now - start >= duration) { stop(); return; }
        const elapsed = now - start;
        const expansion = clamp((elapsed - impactAt) / (expansionEnd - impactAt));
        const tail = clamp((elapsed - expansionEnd) / (duration - expansionEnd));
        const radius = coverage * (1 - (1 - expansion) ** 1.6 + tail * 0.19);
        const strength = clamp((elapsed - impactAt) / 95) * (1 - tail) ** 1.45;
        surface.style.setProperty("--intro-radius", `${radius.toFixed(2)}px`);
        surface.style.setProperty("--intro-strength", strength.toFixed(3));
        homeIntroRipple.radius = radius;
        homeIntroRipple.strength = strength;
        frame = requestAnimationFrame(paint);
      }

      finish.current = stop;
      timeout = window.setTimeout(stop, duration + 100);
      try {
        surface.style.setProperty("--intro-fall-duration", `${impactAt}ms`);
        root.dataset.homeIntro = "playing";
        areas.forEach((area) => { area.inert = true; });
        measure();
        document.addEventListener("keydown", onKey);
        document.addEventListener("visibilitychange", stop);
        window.addEventListener("resize", measure);
        motion.addEventListener("change", stop);
        paint(start);
      } catch {
        stop();
      }
    }

    const inDevelopment = process.env.NODE_ENV === "development";
    const replay = () => play(true);
    const replayFromUrl = inDevelopment && new URLSearchParams(location.search).get("intro") === "replay";
    if (inDevelopment) window.addEventListener("portfolio:replay-intro", replay);
    const startFrame = requestAnimationFrame(() => play(replayFromUrl));
    return () => {
      cancelAnimationFrame(startFrame);
      window.removeEventListener("portfolio:replay-intro", replay);
      finish.current?.();
    };
  }, [pathname]);

  return (
    <div className={styles.intro} ref={layer}>
      <div className={styles.cover} aria-hidden="true" />
      <div className={styles.ripples} aria-hidden="true" />
      <div className={styles.drop} aria-hidden="true" />
      <button type="button" className={styles.skip} ref={skip} onClick={() => finish.current?.()}>건너뛰기</button>
    </div>
  );
}
