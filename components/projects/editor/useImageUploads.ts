"use client";

import { useEffect, useRef, useState } from "react";
import { PROJECT_IMAGE_LIMIT, PROJECT_IMAGE_TYPES } from "@/lib/project-image-rules";

export type UploadState = { phase: "uploading" | "done" | "error"; preview?: string; percent?: number; error?: string };
type Operation = { request?: XMLHttpRequest; preview: string; file: File };

export function useImageUploads(invalidate: () => void) {
  const [states, setStates] = useState<Record<string, UploadState>>({});
  const operations = useRef(new Map<string, Operation>());

  useEffect(() => {
    const current = operations.current;
    return () => {
      for (const operation of current.values()) {
        operation.request?.abort();
        URL.revokeObjectURL(operation.preview);
      }
      current.clear();
    };
  }, []);

  function clear(id: string) {
    const old = operations.current.get(id);
    if (old) {
      operations.current.delete(id);
      old.request?.abort();
      URL.revokeObjectURL(old.preview);
    }
    setStates((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function upload(id: string, file: File, done: (src: string) => void) {
    clear(id);
    const update = (state: UploadState) => setStates((current) => ({ ...current, [id]: state }));
    if (!PROJECT_IMAGE_TYPES.some((type) => type === file.type) || !file.size || file.size > PROJECT_IMAGE_LIMIT) {
      update({ phase: "error", error: "4MB 이하의 JPG, PNG, WebP 이미지를 선택해주세요." });
      return;
    }

    const preview = URL.createObjectURL(file);
    const request = new XMLHttpRequest();
    const operation = { file, preview, request };
    const active = () => operations.current.get(id) === operation;
    operations.current.set(id, operation);
    update({ phase: "uploading", preview, percent: 0 });
    request.open("POST", "/api/project-images");
    request.setRequestHeader("Content-Type", file.type);
    request.responseType = "json";
    request.timeout = 60_000;
    request.upload.onprogress = (event) => {
      if (active() && event.lengthComputable) update({ phase: "uploading", preview, percent: Math.round(event.loaded / event.total * 100) });
    };
    const failed = (error: string) => { if (active()) update({ phase: "error", preview, error }); };
    request.onerror = request.ontimeout = () => failed("업로드하지 못했습니다. 다시 시도해주세요.");
    request.onload = () => {
      if (!active()) return;
      const data = request.response as { src?: string; message?: string } | null;
      if (request.status === 201 && data?.src) {
        operations.current.delete(id);
        done(data.src);
        URL.revokeObjectURL(preview);
        update({ phase: "done" });
      } else {
        if (request.status === 401) invalidate();
        failed(data?.message || "업로드하지 못했습니다. 다시 시도해주세요.");
      }
    };
    request.send(file);
  }

  return {
    states, upload, clear,
    retry(id: string, done: (src: string) => void) {
      const file = operations.current.get(id)?.file;
      if (file) upload(id, file, done);
    },
    canRetry: (id: string) => operations.current.has(id),
  };
}
