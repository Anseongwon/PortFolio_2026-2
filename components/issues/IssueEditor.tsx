"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { combineIssueSections, emptyIssueSections, hasIssueBody, issueSectionNames, type IssueSectionName, type IssueSections } from "@/lib/issue-body";
import { categoryLabels, difficultyLabels, ISSUE_BODY_LIMIT, issueDifficulties, statusLabels } from "@/lib/issue-filters";
import { PROJECT_IMAGE_LIMIT, PROJECT_IMAGE_TYPES, projectImageId } from "@/lib/project-image-rules";
import styles from "@/app/issues/issues.module.css";
import IssueMarkdown from "./IssueMarkdown";

export type IssueEditorFields = {
  title: string; difficulty: string; status: string; body: string;
  projectSlug: string; category: string; tags: string; references: string;
};

export const initialIssueFields: IssueEditorFields = {
  title: "", difficulty: "", status: "", body: "", projectSlug: "", category: "", tags: "", references: "",
};

const formattedBodyLimit = ISSUE_BODY_LIMIT.toLocaleString("ko-KR");
const imageBodyLimitError = "본문에 이미지를 추가할 공간이 부족합니다.";

export default function IssueEditor({ initial = initialIssueFields, initialSections = emptyIssueSections, slug, published, projects }: {
  initial?: IssueEditorFields;
  initialSections?: IssueSections | null;
  slug?: string;
  published: boolean;
  projects: { slug: string; title: string }[];
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [sections, setSections] = useState(initialSections);
  const [imageSection, setImageSection] = useState<IssueSectionName>("상황");
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(initial));
  const [preview, setPreview] = useState(false);
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [alt, setAlt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const sectionInputs = useRef<Partial<Record<IssueSectionName, HTMLTextAreaElement>>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const id = useRef("");
  const busy = useRef(false);
  const disposed = useRef(false);
  const uploadBusy = useRef(false);
  const body = sections ? combineIssueSections(sections) : values.body;
  const current = { ...values, body };
  const snapshot = JSON.stringify(current);
  const dirty = snapshot !== savedSnapshot || Boolean(file);
  const saveDisabled = pending || uploading || Boolean(file);

  useEffect(() => {
    disposed.current = false;
    return () => { disposed.current = true; };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    function unload(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ""; }
    function confirmLink(event: MouseEvent) {
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" ||
          (link.pathname === location.pathname && link.search === location.search)) return;
      if (!window.confirm("저장되지 않은 변경사항이 있습니다. 페이지를 나갈까요?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", confirmLink, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", confirmLink, true);
    };
  }, [dirty]);

  function change(field: keyof IssueEditorFields, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: "" }));
  }

  function changeSection(name: IssueSectionName, value: string) {
    setSections((previous) => previous && ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, body: "" }));
  }

  function focusBodyInput(caret: number, section?: IssueSectionName) {
    window.requestAnimationFrame(() => {
      const input = section ? sectionInputs.current[section] : textarea.current;
      input?.focus();
      input?.setSelectionRange(caret, caret);
    });
  }

  function clearImageFile() {
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  function insert(text: string) {
    if (sections) {
      const next = [sections[imageSection].trimEnd(), text].filter(Boolean).join("\n\n");
      if (combineIssueSections({ ...sections, [imageSection]: next }).length > ISSUE_BODY_LIMIT) {
        setUploadError(imageBodyLimitError);
        return false;
      }
      changeSection(imageSection, next);
      setPreview(false);
      focusBodyInput(next.length, imageSection);
      return true;
    }
    const input = textarea.current;
    const start = input?.selectionEnd ?? values.body.length;
    const piece = `${start ? "\n\n" : ""}${text}\n\n`;
    const next = values.body.slice(0, start) + piece + values.body.slice(start);
    if (next.length > ISSUE_BODY_LIMIT) { setUploadError(imageBodyLimitError); return false; }
    change("body", next);
    setPreview(false);
    focusBodyInput(start + piece.length);
    return true;
  }

  async function upload() {
    if (!file || uploadBusy.current || busy.current) return;
    const description = alt.trim();
    if (!description) { setUploadError("이미지를 설명하는 대체 텍스트를 입력해주세요."); return; }
    if (file.size > PROJECT_IMAGE_LIMIT || !PROJECT_IMAGE_TYPES.some((type) => type === file.type)) {
      setUploadError("4MB 이하의 JPG, PNG, WebP 파일을 선택해주세요.");
      return;
    }
    const escaped = description.replace(/[\\[\]]/g, "\\$&");
    if (body.length + escaped.length + 100 > ISSUE_BODY_LIMIT) { setUploadError(imageBodyLimitError); return; }
    uploadBusy.current = true;
    setUploading(true);
    setUploadError("");
    setMessage("");
    try {
      const response = await fetch("/api/project-images", { method: "POST", headers: { "Content-Type": file.type }, body: file });
      const result: { src?: string; message?: string } = await response.json();
      if (!response.ok || !result.src || !projectImageId(result.src)) {
        setUploadError(result.message ?? "이미지를 업로드하지 못했습니다.");
        return;
      }
      if (insert(`![${escaped}](${result.src})`)) {
        clearImageFile();
        setAlt("");
        setMessage(sections ? `${imageSection} 칸에 이미지를 삽입했습니다.` : "이미지를 본문에 삽입했습니다.");
      }
    } catch { setUploadError("이미지를 업로드하지 못했습니다."); }
    finally { setUploading(false); uploadBusy.current = false; }
  }

  async function save(intent: "draft" | "publish") {
    if (busy.current || uploadBusy.current || file) return;
    setFailure("");
    setMessage("");
    const validation: Record<string, string> = {};
    if (body.length > ISSUE_BODY_LIMIT) validation.body = `본문은 전체 ${formattedBodyLimit}자 이하로 입력해주세요.`;
    if (intent === "publish") {
      if (!values.title.trim()) validation.title = "제목을 입력해주세요.";
      if (!hasIssueBody(body)) validation.body = sections ? "본문을 한 칸 이상 작성해주세요." : "본문 내용을 입력해주세요.";
      if (!values.difficulty) validation.difficulty = "해결 난이도를 선택해주세요.";
      if (!values.status) validation.status = "해결 상태를 선택해주세요.";
    }
    setErrors(validation);
    if (Object.keys(validation).length) {
      setPreview(false);
      setFailure("입력 내용을 확인해주세요.");
      return;
    }
    busy.current = true;
    setPending(true);
    id.current ||= Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    try {
      const response = await fetch("/api/issues/editor", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...current, slug, intent, id: id.current }),
      });
      const result: { slug?: string; isPublic?: boolean; message?: string; errors?: Record<string, string> } = await response.json();
      if (disposed.current) return;
      if (!response.ok || !result.slug) {
        setErrors(result.errors ?? {});
        if (result.errors?.body) setPreview(false);
        setFailure(result.message ?? "저장하지 못했습니다.");
        return;
      }
      setSavedSnapshot(snapshot);
      router.replace("/issues");
    } catch { setFailure("저장하지 못했습니다. 입력 내용은 그대로 있습니다."); }
    finally { busy.current = false; if (!disposed.current) setPending(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent).submitter;
    if (button instanceof HTMLButtonElement) void save(button.value === "draft" ? "draft" : "publish");
  }

  const fieldError = (field: keyof IssueEditorFields) => errors[field] && <small id={`error-${field}`} className={styles.fieldError}>{errors[field]}</small>;
  const attributes = (field: keyof IssueEditorFields) => ({
    "aria-invalid": Boolean(errors[field]), "aria-describedby": errors[field] ? `error-${field}` : undefined,
  });

  return (
    <form className={`${styles.issueForm} glass-edge glass-medium radius-panel`} onSubmit={submit}>
      <fieldset className={styles.editorFields} disabled={pending || uploading}>
        <label>제목 * <input maxLength={160} value={values.title} onChange={(event) => change("title", event.target.value)} {...attributes("title")} />{fieldError("title")}</label>
        <div className={styles.formRow}>
          <label>해결 난이도 * <select value={values.difficulty} onChange={(event) => change("difficulty", event.target.value)} {...attributes("difficulty")}>
            <option value="">선택</option>{issueDifficulties.map((value) => <option value={value} key={value}>{difficultyLabels[value]}</option>)}
          </select>{fieldError("difficulty")}</label>
          <label>해결 상태 * <select value={values.status} onChange={(event) => change("status", event.target.value)} {...attributes("status")}>
            <option value="">선택</option>{(["unresolved", "partial", "resolved"] as const).map((value) => <option value={value} key={value}>{statusLabels[value]}</option>)}
          </select>{fieldError("status")}</label>
        </div>
        <div className={styles.adminLinks}>
          {!sections && <button type="button" onClick={() => {
            if (!body.trim() || window.confirm("기존 본문을 상황 칸으로 옮길까요?")) {
              setSections({ ...emptyIssueSections, 상황: body });
              setPreview(false);
              window.requestAnimationFrame(() => sectionInputs.current.상황?.focus());
            }
          }}>구조화된 양식으로 전환</button>}
          <button type="button" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? "본문 편집" : "미리보기"}</button>
        </div>
        <div hidden={preview}>
          {sections ? (
            <fieldset className={styles.issueSections}>
              <legend>본문 *</legend>
              {issueSectionNames.map((name) => (
                <label key={name}>{name}
                  <textarea ref={(input) => { if (input) sectionInputs.current[name] = input; else delete sectionInputs.current[name]; }}
                    rows={5} maxLength={ISSUE_BODY_LIMIT} value={sections[name]}
                    onChange={(event) => changeSection(name, event.target.value)} {...attributes("body")} />
                </label>
              ))}
            </fieldset>
          ) : (
            <label>본문 * <textarea ref={textarea} rows={16} maxLength={ISSUE_BODY_LIMIT} value={values.body}
              onChange={(event) => change("body", event.target.value)} {...attributes("body")} /></label>
          )}
          <small>{body.length.toLocaleString("ko-KR")}/{formattedBodyLimit}자 · Markdown</small>
          {fieldError("body")}
        </div>
        {preview && <div className={`${styles.previewBox} glass-frame glass-subtle`} aria-label="본문 미리보기">{body.trim() ? <IssueMarkdown body={body} preview /> : <p>본문을 작성하면 여기에 표시됩니다.</p>}</div>}
        <details className={`${styles.editorOptions} glass-frame glass-subtle`}>
          <summary>본문 이미지 업로드</summary>
          <p>JPG·PNG·WebP · 파일당 최대 4MB</p>
          <label>이미지 파일 <input ref={fileInput} type="file" accept={PROJECT_IMAGE_TYPES.join(",")} onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setUploadError("");
          }} /></label>
          <label>대체 텍스트 <input maxLength={160} value={alt} onChange={(event) => setAlt(event.target.value)} /></label>
          {sections && <label>삽입할 칸 <select value={imageSection} onChange={(event) => setImageSection(event.target.value as IssueSectionName)}>
            {issueSectionNames.map((name) => <option key={name} value={name}>{name}</option>)}
          </select></label>}
          <div className={styles.adminLinks}>
            <button type="button" disabled={!file || uploading} onClick={() => void upload()}>{uploading ? "업로드 중…" : "업로드 후 본문에 삽입"}</button>
            {file && <button type="button" onClick={() => { clearImageFile(); setUploadError(""); }}>파일 선택 취소</button>}
          </div>
          {uploadError && <small role="alert" className={styles.fieldError}>{uploadError}</small>}
        </details>
        <details className={`${styles.editorOptions} glass-frame glass-subtle`} open={Boolean(errors.projectSlug || errors.category || errors.tags || errors.references) || undefined}>
          <summary>프로젝트·유형·태그·참고 링크</summary>
          <div className={styles.formRow}>
            <label>관련 프로젝트 <select value={values.projectSlug} onChange={(event) => change("projectSlug", event.target.value)} {...attributes("projectSlug")}>
              <option value="">선택 안 함</option>
              {values.projectSlug && !projects.some((project) => project.slug === values.projectSlug) && <option value={values.projectSlug}>{values.projectSlug}</option>}
              {projects.map((project) => <option key={project.slug} value={project.slug}>{project.title}</option>)}
            </select>{fieldError("projectSlug")}</label>
            <label>문제 유형 <select value={values.category} onChange={(event) => change("category", event.target.value)} {...attributes("category")}>
              <option value="">선택 안 함</option>{Object.entries(categoryLabels).filter(([value]) => value !== "deployment" || values.category === "deployment")
                .map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>{fieldError("category")}</label>
          </div>
          <label>기술 태그 (쉼표로 구분) <input maxLength={900} value={values.tags} onChange={(event) => change("tags", event.target.value)} {...attributes("tags")} />{fieldError("tags")}</label>
          <label>참고 링크 (한 줄에 하나씩) <textarea rows={3} maxLength={5010} value={values.references}
            onChange={(event) => change("references", event.target.value)} {...attributes("references")} />{fieldError("references")}</label>
        </details>
      </fieldset>
      <footer className={styles.adminLinks}>
        {!published && <button type="submit" value="draft" disabled={saveDisabled}>임시저장</button>}
        <button className={styles.primary} type="submit" value="publish" disabled={saveDisabled}>
          {published ? "변경사항 저장" : "공개하기"}
        </button>
        {published && slug && <Link href={`/issues/${slug}`}>공개 글 보기</Link>}
      </footer>
      {uploading && <p role="status">이미지를 업로드하는 중입니다.</p>}
      {file && !uploading && <p>선택한 이미지를 삽입하거나 파일 선택을 취소한 후 저장할 수 있습니다.</p>}
      {pending && <p role="status">저장 중…</p>}
      {failure && <p role="alert" className={styles.fieldError}>{failure}</p>}
      {message && <p role="status">{message}</p>}
    </form>
  );
}
