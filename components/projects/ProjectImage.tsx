"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "@/app/projects/projects.module.css";
import { PROJECT_IMAGE_PREFIX } from "@/lib/project-image-rules";

export default function ProjectImage({ src, alt, className, sizes }: {
  src?: string;
  alt: string;
  className: string;
  sizes: string;
}) {
  const [failedSource, setFailedSource] = useState<string>();
  return (
    <span className={`${styles.imageFrame} ${className} glass-media glass-control`}>
      {src && failedSource !== src ? (
        <Image alt={alt} fill onError={() => setFailedSource(src)} sizes={sizes} src={src}
          unoptimized={src.startsWith("https://") || src.startsWith("blob:") || src.startsWith(PROJECT_IMAGE_PREFIX)} />
      ) : (
        <span className={styles.imageFallback} aria-hidden={!alt}>
          <svg aria-hidden="true" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="m4 16 5-5 4 4 3-3 4 4" />
            <circle cx="15.5" cy="8.5" r="1" />
          </svg>
          <span>이미지 없음</span>
        </span>
      )}
    </span>
  );
}
