"use client";

import { useEffect, useState } from "react";
import styles from "@/app/projects/projects.module.css";

export type ProjectSectionLink = { id: string; label: string };

export default function ProjectContents({ sections }: { sections: ProjectSectionLink[] }) {
  const [current, setCurrent] = useState<string | undefined>(sections[0]?.id);

  useEffect(() => {
    let frame = 0;
    const targets = sections.flatMap(({ id }) => {
      const element = document.getElementById(id);
      return element ? [{ id, element }] : [];
    });
    if (!targets.length) return;

    function update() {
      frame = 0;
      const header = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
      const anchorMargin = Number.parseFloat(getComputedStyle(targets[0].element).scrollMarginTop) || 0;
      const offset = Math.max(header + 16, anchorMargin + 4);
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const active = maxScroll > 2 && window.scrollY >= maxScroll - 3
        ? targets.at(-1)
        : targets.findLast(({ element }) => element.getBoundingClientRect().top <= offset) ?? targets[0];
      setCurrent(active?.id);
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("hashchange", schedule);
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("hashchange", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, [sections]);

  if (!sections.length) return null;
  return (
    <nav aria-label="프로젝트 상세 목차" className={styles.contents}>
      <ul>
        {sections.map(({ id, label }) => (
          <li key={id}><a aria-current={current === id ? "location" : undefined} href={`#${id}`}>{label}</a></li>
        ))}
      </ul>
    </nav>
  );
}
