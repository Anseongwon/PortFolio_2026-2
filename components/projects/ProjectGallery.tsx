"use client";

import { useRef, useState } from "react";

import styles from "@/app/projects/projects.module.css";
import type { Project } from "@/types/project";
import ProjectImage from "./ProjectImage";

type GalleryImage = NonNullable<Project["gallery"]>[number];

export default function ProjectGallery({ images, preview = false }: { images: GalleryImage[]; preview?: boolean }) {
  const [active, choose] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const image = images[active] ?? images[0];
  if (!image) return null;
  const title = image.title || `화면 ${active + 1}`;
  const displayedImage = <ProjectImage alt={image.alt || title} className={styles.galleryImage} src={image.src} sizes="(max-width: 760px) 94vw, 890px" />;

  return (
    <>
      <figure className={styles.gallery}>
        {preview ? displayedImage : <button aria-label={`${title} 확대`} className={styles.galleryMain} ref={opener} type="button" onClick={() => {
          dialog.current?.showModal();
          close.current?.focus();
        }}>
          {displayedImage}
          <span aria-hidden="true" className={`${styles.expand} glass-control`}>⤢</span>
        </button>}
        {images.length > 1 && (
          <ul aria-label="주요 화면 선택" className={styles.thumbs}>
            {images.map((item, index) => (
              <li key={item.src}>
                <button aria-label={item.title || `화면 ${index + 1}`} aria-pressed={active === index} onClick={() => choose(index)} type="button">
                  <ProjectImage alt="" className={styles.thumbImage} src={item.src} sizes="130px" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {(image.title || image.alt) && <figcaption aria-live="polite">{[image.title, image.alt !== image.title ? image.alt : ""].filter(Boolean).join(" · ")}</figcaption>}
      </figure>
      {!preview && <dialog aria-label="프로젝트 화면 확대" className={`${styles.imageDialog} glass-edge glass-medium radius-card`} ref={dialog} onClose={() => opener.current?.focus()}>
        <div className={styles.dialogBar}>
          <a href={image.src} rel="noreferrer" target="_blank">원본 이미지 열기 ↗</a>
          <button className={styles.button} ref={close} type="button" onClick={() => dialog.current?.close()}>닫기</button>
        </div>
        <ProjectImage alt={image.alt} className={styles.dialogImage} src={image.src} sizes="94vw" />
      </dialog>}
    </>
  );
}
