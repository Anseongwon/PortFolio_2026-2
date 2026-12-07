"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef } from "react";
import { introShape } from "./home-intro-shape";
import { homeIntroStorageKey } from "./home-intro-state";
import styles from "./home-intro.module.css";

const impactAt = 500;
const expansionEnd = 1730;
const duration = 2000;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export default function HomeIntro() {
  const pathname = usePathname();
  const id = useId();
  const mask = `${id}-mask`;
  const shapeId = `${id}-shape`;
  const washId = `${id}-wash`;
  const diffusionId = `${id}-diffusion`;
  const material = `${id}-material`;
  const layer = useRef<HTMLDivElement>(null);
  const scene = useRef<SVGSVGElement>(null);
  const shape = useRef<SVGPathElement>(null);
  const wash = useRef<SVGPathElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const finish = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    const surface = layer.current;
    const svg = scene.current;
    const path = shape.current;
    const washPath = wash.current;
    const root = document.documentElement;
    if (!surface || !svg || !path || pathname !== "/") return;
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
      let width = 0;
      let height = 0;
      let progress = 0;
      const start = performance.now();

      function drawSpread() {
        path?.setAttribute("d", introShape(width, height, progress));
        washPath?.setAttribute("d", introShape(width, height, progress, true));
      }

      function measure() {
        if (!surface || !svg || !path) return;
        const bounds = surface.getBoundingClientRect();
        width = Math.max(1, bounds.width);
        height = Math.max(1, bounds.height);
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        if (surface.dataset.expanding !== undefined) drawSpread();
      }

      function stop() {
        finish.current = undefined;
        const restoreFocus = document.activeElement === skip.current;
        cancelAnimationFrame(frame);
        window.clearTimeout(timeout);
        delete root.dataset.homeIntro;
        if (surface) delete surface.dataset.expanding;
        path?.removeAttribute("d");
        washPath?.removeAttribute("d");
        svg?.removeAttribute("viewBox");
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
        if (!surface || !path || document.hidden || now - start >= duration) { stop(); return; }
        const elapsed = now - start;
        if (elapsed >= impactAt) {
          const expansion = clamp((elapsed - impactAt) / (expansionEnd - impactAt));
          if (expansion !== progress || surface.dataset.expanding === undefined) {
            progress = expansion;
            drawSpread();
            surface.dataset.expanding = "";
          }
          const fade = clamp((elapsed - impactAt - 85) / (duration - impactAt - 85));
          surface.style.setProperty("--intro-wash-opacity", (0.48 * (1 - fade * fade * (3 - 2 * fade))).toFixed(3));
        }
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
      <svg aria-hidden="true" className={styles.scene} ref={scene} preserveAspectRatio="none">
        <defs>
          <path id={shapeId} ref={shape} />
          <path id={washId} ref={wash} />
          <filter id={diffusionId} filterUnits="userSpaceOnUse" x="-4%" y="-4%" width="108%" height="108%" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="10" />
          </filter>
          <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
            <rect width="100%" height="100%" fill="white" />
            <g filter={`url(#${diffusionId})`}>
              <use href={`#${washId}`} fill="#b4b4b4" />
              <use href={`#${shapeId}`} fill="black" />
            </g>
          </mask>
          <radialGradient id={material} cx="31%" cy="24%" r="80%">
            <stop offset="0%" className={styles.gelLight} />
            <stop offset="56%" className={styles.gelMid} />
            <stop offset="100%" className={styles.gelShade} stopOpacity="0.25" />
          </radialGradient>
        </defs>
        <rect className={styles.cover} width="100%" height="100%" mask={`url(#${mask})`} />
        <use className={styles.wash} href={`#${washId}`} fill={`url(#${material})`} filter={`url(#${diffusionId})`} />
      </svg>
      <div className={styles.drop} aria-hidden="true" />
      <button type="button" className={styles.skip} ref={skip} onClick={() => finish.current?.()}>건너뛰기</button>
    </div>
  );
}
