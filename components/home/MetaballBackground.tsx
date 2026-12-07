"use client";

import { useEffect, useRef } from "react";
import { createMetaballRenderer } from "./metaball-renderer";
import styles from "./metaball-background.module.css";

export default function MetaballBackground() {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const surface = canvas.current;
    const container = layer.current;
    if (!surface || !container) return;
    let gl: WebGL2RenderingContext | null;
    try {
      gl = surface.getContext("webgl2", {
        alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power",
      });
    } catch {
      return;
    }
    if (!gl) return;
    const context = gl;
    const compact = matchMedia("(max-width: 767px)");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    let renderer: ReturnType<typeof createMetaballRenderer> = null;
    let frame = 0;
    let previous = 0;
    let elapsed = 0;
    let needsPaint = true;

    function cancel() {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    }

    function paint(now: number) {
      frame = 0;
      if (!renderer || !container || document.hidden || context.isContextLost()) return;
      const still = reducedMotion.matches;
      const delta = previous ? now - previous : 0;
      if (needsPaint || !previous || delta >= 1000 / renderer.fps - 2) {
        if (!still) elapsed += Math.min(delta, 100) / 1000;
        const { width, height } = container.getBoundingClientRect();
        if (width && height) {
          renderer.draw(width, height, elapsed, root.dataset.theme === "dark");
          if (container.dataset.ready !== "true") container.dataset.ready = "true";
        }
        previous = now;
        needsPaint = false;
      }
      if (!still) frame = requestAnimationFrame(paint);
    }

    function repaint() {
      needsPaint = true;
      if (renderer && !frame && !document.hidden) frame = requestAnimationFrame(paint);
    }

    function setup() {
      cancel();
      renderer?.destroy();
      renderer = context.isContextLost() ? null : createMetaballRenderer(context, compact.matches);
      if (!renderer && container) delete container.dataset.ready;
      repaint();
    }

    function onContextLoss(event: Event) {
      event.preventDefault();
      cancel();
      renderer = null;
      if (container) delete container.dataset.ready;
    }

    function onVisibility() {
      if (document.hidden) cancel();
      else repaint();
    }

    const resize = new ResizeObserver(repaint);
    const theme = new MutationObserver(repaint);
    resize.observe(container);
    theme.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    compact.addEventListener("change", setup);
    reducedMotion.addEventListener("change", onVisibility);
    document.addEventListener("visibilitychange", onVisibility);
    surface.addEventListener("webglcontextlost", onContextLoss);
    surface.addEventListener("webglcontextrestored", setup);
    setup();

    return () => {
      cancel();
      renderer?.destroy();
      delete container.dataset.ready;
      resize.disconnect();
      theme.disconnect();
      compact.removeEventListener("change", setup);
      reducedMotion.removeEventListener("change", onVisibility);
      document.removeEventListener("visibilitychange", onVisibility);
      surface.removeEventListener("webglcontextlost", onContextLoss);
      surface.removeEventListener("webglcontextrestored", setup);
    };
  }, []);

  return (
    <div ref={layer} className={styles.background} aria-hidden="true">
      <canvas ref={canvas} className={styles.canvas} />
    </div>
  );
}
