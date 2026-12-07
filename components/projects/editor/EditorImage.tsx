"use client";

import { useId } from "react";
import ProjectImage from "../ProjectImage";
import { projectImageSource } from "@/lib/project-fields";
import type { useImageUploads } from "./useImageUploads";
import styles from "./editor.module.css";

export default function EditorImage({
  id, label, src, onChange, uploads,
}: {
  id: string;
  label: string;
  src: string;
  onChange: (src: string) => void;
  uploads: ReturnType<typeof useImageUploads>;
}) {
  const inputId = useId();
  const state = uploads.states[id];
  const preview = state?.preview || projectImageSource(src);
  return (
    <div className={styles.imageField}>
      <ProjectImage src={preview} alt={label} className={styles.imageThumb} sizes="140px" />
      <div>
        <label className={`${styles.fileButton} glass-control`} htmlFor={inputId}>{preview ? "교체" : "이미지 선택"}<span className="sr-only"> · {label}</span></label>
        <input className="sr-only" id={inputId} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) uploads.upload(id, file, onChange);
          event.currentTarget.value = "";
        }} />
        {(preview || state?.phase === "error") && <button type="button" onClick={() => { uploads.clear(id); onChange(""); }}>제거</button>}
        <small>JPG, PNG, WebP · 최대 4MB</small>
        {state?.phase === "uploading" && <p role="status">
          업로드 중 {state.percent}%
          <progress aria-label={`${label} 업로드 진행률`} max={100} value={state.percent} />
        </p>}
        {state?.phase === "done" && <p role="status">업로드 완료</p>}
        {state?.phase === "error" && <p role="alert" className={styles.error}>{state.error}{" "}
          {uploads.canRetry(id) && <button type="button" onClick={() => uploads.retry(id, onChange)}>재시도</button>}
        </p>}
        <details>
          <summary>이미지 URL 사용</summary>
          <input aria-label={`${label} URL`} value={src} placeholder="/images/projects/… 또는 https://…" maxLength={500} onChange={(event) => {
            uploads.clear(id);
            onChange(event.target.value);
          }} />
        </details>
      </div>
    </div>
  );
}
