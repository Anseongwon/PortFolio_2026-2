"use client";

import { type DragEvent, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { saveProject } from "@/app/projects/actions";
import { useAdminStatus } from "@/components/layout/AdminStatus";
import { projectImageSource, projectLink } from "@/lib/project-fields";
import { projectStatusLabel } from "@/lib/project-labels";
import type { Project } from "@/types/project";
import ProjectCard from "../ProjectCard";
import ProjectDetailContent from "../ProjectDetailContent";
import EditorImage from "./EditorImage";
import { editorChanges, editorPayload, initialValues, reorder, type EditorValues } from "./editor-state";
import { useImageUploads } from "./useImageUploads";
import styles from "./editor.module.css";

const sections = {
  overview: { label: "프로젝트 개요", hint: "왜 만들었는지와 해결하려던 문제를 설명하세요.", limit: 1500 },
  gallery: { label: "주요 화면", hint: "화면을 선택하고 필요한 경우 이름과 설명을 적어주세요." },
  featureItems: { label: "주요 기능", hint: "기능의 이름과 필요한 설명을 나누어 작성하세요." },
  role: { label: "내 기여", hint: "직접 맡은 역할과 기여를 적어주세요.", limit: 500 },
  architecture: { label: "기술 구조 설명", hint: "구성 요소와 기술 설계의 이유를 설명하세요.", limit: 3000 },
  learnings: { label: "배운 점", hint: "시행착오와 배운 내용을 정리하세요.", limit: 1500 },
} as const;
type Section = keyof typeof sections;
const sectionKeys = Object.keys(sections) as Section[];

function hasValue(value: EditorValues[Section]) {
  if (typeof value === "string") return Boolean(value.trim());
  return value.some((item) => "src" in item
    ? Boolean(item.src.trim() || item.title.trim() || item.alt.trim())
    : Boolean(item.name.trim() || item.description.trim()));
}

const leaveNotice = "저장되지 않은 변경이 있습니다. 페이지를 나갈까요?";
const screenDragType = "application/x-portfolio-screen";
const saveTime = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Seoul" });

function makeKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export default function ProjectEditor({ project, suggestions }: { project?: Project; suggestions: string[] }) {
  const router = useRouter();
  const [values, setValues] = useState(() => initialValues(project));
  const [shown, setShown] = useState(() => sectionKeys.filter((key) => hasValue(values[key])));
  const [toAdd, setToAdd] = useState<Section | "">("");
  const [techText, setTechText] = useState("");
  const [techError, setTechError] = useState("");
  const [published, setPublished] = useState(Boolean(project && project.isPublic !== false));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedAt, setSavedAt] = useState<number>();
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [mobilePreview, setMobilePreview] = useState(false);
  const { session, invalidate } = useAdminStatus();
  const uploads = useImageUploads(invalidate);
  const baseline = useRef(editorPayload(values));
  const slug = useRef(project?.slug);
  const draftId = useRef<string | undefined>(undefined);
  const busy = useRef(false);
  const failed = useRef<string | undefined>(undefined);
  const lastIntent = useRef<"draft" | "publish">("draft");
  const returnAfterSave = useRef(false);
  const disposed = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const techList = useId();
  const detailsId = useId();
  const payload = useMemo(() => editorPayload(values), [values]);
  const snapshot = JSON.stringify(payload);
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const dirty = savedSnapshot !== snapshot;
  const uploadPending = Object.values(uploads.states).some(({ phase }) => phase === "uploading");
  const uploadError = Object.values(uploads.states).some(({ phase }) => phase === "error");
  const incompleteScreen = values.gallery.some(({ src, title, alt }) => !src.trim() && Boolean(title.trim() || alt.trim()));
  const blocksSave = uploadPending || uploadError || incompleteScreen;
  const guard = dirty || blocksSave || Boolean(techText.trim());

  useEffect(() => {
    disposed.current = false;
    return () => { disposed.current = true; };
  }, []);

  const save = useCallback(async (intent: "draft" | "publish", manual = true) => {
    if (busy.current || session === null || blocksSave) return;
    lastIntent.current = intent;
    const validation: Record<string, string> = {};
    if (intent === "publish") {
      if (!payload.title.trim()) validation.title = "프로젝트 이름을 입력해주세요.";
      if (!payload.summary.trim()) validation.summary = "한 줄 소개를 입력해주세요.";
      if (!payload.type) validation.type = "개인 또는 팀을 선택해주세요.";
      for (const key of ["githubUrl", "demoUrl"] as const) {
        if (payload[key].trim() && !projectLink(payload[key])) validation[key] = "HTTPS 주소를 입력해주세요.";
      }
    }
    if (payload.startedAt && payload.endedAt && payload.endedAt < payload.startedAt) {
      validation.endedAt = "종료일은 시작일보다 빠를 수 없습니다.";
    }
    setErrors(validation);
    if (Object.keys(validation).length) {
      if (validation.endedAt || validation.githubUrl || validation.demoUrl) {
        const details = document.getElementById(detailsId);
        if (details instanceof HTMLDetailsElement) details.open = true;
      }
      failed.current = snapshot;
      setStatus("error");
      setMessage("입력한 내용을 확인해주세요.");
      return;
    }

    busy.current = true;
    setStatus("saving");
    setMessage("");
    const currentSlug = slug.current;
    const sent = currentSlug ? editorChanges(payload, baseline.current) : payload;
    if (!currentSlug) draftId.current ??= makeKey();
    try {
      const response = await fetch("/api/projects/editor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: sent, slug: currentSlug, intent, draftId: draftId.current }),
      });
      if (disposed.current) return;
      const data = await response.json();
      if (response.status === 401) {
        failed.current = snapshot;
        setStatus("error");
        setMessage("관리자 인증이 만료되었습니다. 작성한 내용은 그대로 있습니다.");
        invalidate();
        return;
      }
      if (!response.ok) {
        failed.current = snapshot;
        setStatus("error");
        setMessage(typeof data.error === "string" ? data.error : data.message || "저장 요청을 처리하지 못했습니다.");
        return;
      }
      const result = data as Awaited<ReturnType<typeof saveProject>>;
      if (disposed.current) return;
      if ("error" in result) {
        failed.current = snapshot;
        setStatus("error");
        setMessage(result.error || "저장하지 못했습니다.");
        if ("fieldErrors" in result && result.fieldErrors) setErrors(result.fieldErrors);
        if ("needsLogin" in result) invalidate();
        return;
      }
      slug.current = result.project.slug;
      baseline.current = payload;
      failed.current = undefined;
      setSavedSnapshot(snapshot);
      setSavedAt(Date.now());
      setPublished(result.project.isPublic !== false);
      returnAfterSave.current = manual;
      setStatus("saved");
      if (!currentSlug) window.history.replaceState(null, "", `/projects/manage/${result.project.slug}`);
    } catch {
      if (disposed.current) return;
      failed.current = snapshot;
      setMessage("서버에 저장하지 못했습니다. 작성한 내용은 그대로 있습니다.");
      setStatus("error");
    } finally {
      busy.current = false;
    }
  }, [blocksSave, detailsId, invalidate, payload, session, snapshot]);

  useEffect(() => {
    if (published || !dirty || status === "saving" || blocksSave || session === null || failed.current === snapshot) return;
    const timer = window.setTimeout(() => void save("draft", false), 1800);
    return () => window.clearTimeout(timer);
  }, [blocksSave, dirty, published, save, session, snapshot, status]);

  useEffect(() => {
    if (status !== "saved" || !returnAfterSave.current) return;
    returnAfterSave.current = false;
    if (!guard) router.replace("/projects");
  }, [guard, router, status]);

  useEffect(() => {
    if (!guard) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    function handleLink(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      if (link.pathname === window.location.pathname && link.search === window.location.search) return;
      if (!window.confirm(leaveNotice)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", handleLink, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", handleLink, true);
    };
  }, [guard]);

  function change<Key extends keyof EditorValues>(field: Key, value: EditorValues[Key]) {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function updateScreen(id: string, patch: Partial<EditorValues["gallery"][number]>) {
    setValues((current) => ({ ...current, gallery: current.gallery.map((item) => item.id === id ? { ...item, ...patch } : item) }));
  }

  function updateFeature(id: string, patch: Partial<EditorValues["featureItems"][number]>) {
    setValues((current) => ({ ...current, featureItems: current.featureItems.map((item) => item.id === id ? { ...item, ...patch } : item) }));
  }

  function dropScreen(event: DragEvent, index: number) {
    if (!event.dataTransfer.types.includes(screenDragType)) return;
    event.preventDefault();
    const id = event.dataTransfer.getData(screenDragType);
    const from = values.gallery.findIndex((item) => item.id === id);
    if (from >= 0 && from !== index) change("gallery", reorder(values.gallery, from, index - from));
  }

  function removeSection(key: Section) {
    if ((hasValue(values[key]) || (key === "gallery" && values.gallery.some(({ id }) => uploads.states[id]))) &&
      !window.confirm(`'${sections[key].label}'의 작성 내용을 제거할까요?`)) return;
    if (key === "gallery") values.gallery.forEach(({ id }) => uploads.clear(id));
    change(key, key === "gallery" || key === "featureItems" ? [] : "");
    setShown((current) => current.filter((field) => field !== key));
  }

  function addTag() {
    const name = techText.trim();
    if (!name) { setTechError("기술명을 입력해주세요."); return; }
    if (values.techStack.some((item) => item.toLocaleLowerCase("ko") === name.toLocaleLowerCase("ko"))) {
      setTechError("이미 추가한 기술입니다.");
      return;
    }
    if (values.techStack.length >= 20) { setTechError("기술은 20개까지 추가할 수 있습니다."); return; }
    change("techStack", [...values.techStack, name]);
    setTechText("");
    setTechError("");
  }

  const detailCount = sectionKeys.filter((key) => hasValue(values[key])).length;
  const linkCount = [values.githubUrl, values.demoUrl, values.startedAt, values.endedAt, values.period, values.status].filter((item) => item.trim()).length;
  const preview: Project = {
    ...project,
    ...payload,
    slug: project?.slug ?? "preview",
    type: payload.type || undefined,
    status: payload.status || undefined,
    title: payload.title.trim(),
    summary: payload.summary.trim(),
    overview: payload.overview.trim(),
    role: payload.role.trim(),
    architecture: payload.architecture.trim(),
    learnings: payload.learnings.trim(),
    thumbnail: uploads.states.main?.preview || projectImageSource(payload.thumbnail),
    features: [],
    gallery: values.gallery.flatMap(({ id, src, title, alt }) => {
      const display = uploads.states[id]?.preview || projectImageSource(src);
      return display ? [{ src: display, title, alt }] : [];
    }),
    githubUrl: projectLink(payload.githubUrl),
    demoUrl: projectLink(payload.demoUrl),
  };
  const errorFor = (key: string) => errors[key] && <small className={styles.error} role="alert">{errors[key]}</small>;

  return (
    <div className={styles.workspace}>
      <div className={styles.form} aria-label="프로젝트 작성">
        <section className={`${styles.panel} glass-edge glass-medium radius-panel`}>
          <h2>기본 정보</h2>
          <label>프로젝트 이름 <span className={styles.required}>*</span>
            <input aria-required="true" aria-invalid={Boolean(errors.title)} value={values.title} maxLength={80} onChange={(event) => change("title", event.target.value)} />
            {errorFor("title")}
          </label>
          <label>한 줄 소개 <span className={styles.required}>*</span>
            <textarea aria-required="true" aria-invalid={Boolean(errors.summary)} value={values.summary} maxLength={300} rows={2} onChange={(event) => change("summary", event.target.value)} />
            {errorFor("summary")}
          </label>
          <fieldset>
            <legend>프로젝트 유형 <span className={styles.required}>*</span></legend>
            <div className={styles.segments}>
              <button type="button" aria-pressed={values.type === "personal"} onClick={() => change("type", "personal")}>개인</button>
              <button type="button" aria-pressed={values.type === "team"} onClick={() => change("type", "team")}>팀</button>
            </div>
            {errorFor("type")}
          </fieldset>
        </section>

        <section className={`${styles.panel} glass-edge glass-medium radius-panel`}>
          <h2>대표 이미지</h2>
          <EditorImage id="main" label="대표 이미지" src={values.thumbnail} uploads={uploads} onChange={(src) => change("thumbnail", src)} />
          {values.thumbnail && <label className={styles.checkbox}>
            <input type="checkbox" checked={values.includeThumbnailInGallery} onChange={(event) => change("includeThumbnailInGallery", event.target.checked)} />
            대표 이미지를 주요 화면에 포함
          </label>}
          <label htmlFor={`${techList}-input`}>사용 기술</label>
          <div className={styles.row}>
            <input id={`${techList}-input`} list={techList} value={techText} maxLength={40} placeholder="예: Next.js" onChange={(event) => {
              setTechText(event.target.value); setTechError("");
            }} onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); addTag(); }
            }} />
            <datalist id={techList}>{suggestions.filter((suggestion) => !values.techStack.some((tag) =>
              tag.toLocaleLowerCase("ko") === suggestion.toLocaleLowerCase("ko"),
            )).map((suggestion) => <option key={suggestion} value={suggestion} />)}</datalist>
            <button type="button" onClick={addTag}>기술 추가</button>
          </div>
          {techError && <small role="alert" className={styles.error}>{techError}</small>}
          {values.techStack.length > 0 && <ul className={styles.chips}>{
            values.techStack.map((tag, index) => <li className="glass-control radius-pill" key={`${tag}-${index}`}>
              {tag}<button type="button" aria-label={`${tag} 제거`} onClick={() => change("techStack", values.techStack.filter((_, i) => i !== index))}>×</button>
            </li>)
          }</ul>}
        </section>

        <details className={`${styles.panel} glass-edge glass-medium radius-panel`}>
          <summary>상세 내용 추가 <span>{detailCount ? `${detailCount}개 작성됨` : "선택"}</span></summary>
          <div className={styles.foldBody}>
            <div className={styles.row}>
              <select aria-label="추가할 상세 항목" value={toAdd} onChange={(event) => setToAdd(event.target.value as Section | "")}>
                <option value="">항목 선택</option>
                {sectionKeys.filter((key) => !shown.includes(key)).map((key) => <option key={key} value={key}>{sections[key].label}</option>)}
              </select>
              <button type="button" disabled={!toAdd} onClick={() => {
                if (toAdd) setShown((current) => [...current, toAdd]);
                setToAdd("");
              }}>항목 추가</button>
            </div>
            {shown.map((key) => (
              <section className={styles.item} key={key}>
                <div className={styles.row}><h3>{sections[key].label}</h3><button type="button" onClick={() => removeSection(key)}>{sections[key].label} 제거</button></div>
                <p>{sections[key].hint}</p>
                {key === "gallery" ? <>
                  {values.gallery.map((item, index) => <fieldset key={item.id} className={styles.item}
                    onDragOver={(event) => {
                      if (event.dataTransfer.types.includes(screenDragType)) {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "move";
                      }
                    }}
                    onDrop={(event) => dropScreen(event, index)}
                  >
                    <legend>화면 {index + 1}</legend>
                    <EditorImage id={item.id} src={item.src} label={`화면 ${index + 1}`} uploads={uploads} onChange={(src) => updateScreen(item.id, { src })} />
                    <label>화면 이름 <input value={item.title} maxLength={80} onChange={(event) => updateScreen(item.id, { title: event.target.value })} /></label>
                    <label>화면 설명 <input value={item.alt} maxLength={180} onChange={(event) => updateScreen(item.id, { alt: event.target.value })} /></label>
                    <div className={styles.row}>
                      <span aria-hidden="true" className={styles.dragHandle} draggable onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData(screenDragType, item.id);
                      }}>⠿</span>
                      <button type="button" disabled={index === 0} onClick={() => change("gallery", reorder(values.gallery, index, -1))}>위로</button>
                      <button type="button" disabled={index === values.gallery.length - 1} onClick={() => change("gallery", reorder(values.gallery, index, 1))}>아래로</button>
                      <button type="button" onClick={() => {
                        if (!hasValue([item]) && !uploads.states[item.id] || window.confirm("이 화면을 목록에서 제거할까요?")) {
                          uploads.clear(item.id);
                          change("gallery", values.gallery.filter(({ id }) => id !== item.id));
                        }
                      }}>화면 제거</button>
                    </div>
                  </fieldset>)}
                  <button type="button" disabled={values.gallery.length >= 20} onClick={() => change("gallery", [...values.gallery, { id: makeKey(), src: "", title: "", alt: "" }])}>화면 추가</button>
                </> : key === "featureItems" ? <>
                  {values.featureItems.map((item, index) => <fieldset key={item.id} className={styles.item}>
                    <legend>기능 {index + 1}</legend>
                    <label>기능 이름 <input value={item.name} maxLength={180} onChange={(event) => updateFeature(item.id, { name: event.target.value })} /></label>
                    <label>설명 <textarea value={item.description} maxLength={1500} rows={2} onChange={(event) => updateFeature(item.id, { description: event.target.value })} /></label>
                    <div className={styles.row}>
                      <button type="button" disabled={index === 0} onClick={() => change("featureItems", reorder(values.featureItems, index, -1))}>위로</button>
                      <button type="button" disabled={index === values.featureItems.length - 1} onClick={() => change("featureItems", reorder(values.featureItems, index, 1))}>아래로</button>
                      <button type="button" onClick={() => {
                        if (!hasValue([item]) || window.confirm("이 기능을 제거할까요?")) change("featureItems", values.featureItems.filter(({ id }) => id !== item.id));
                      }}>기능 제거</button>
                    </div>
                  </fieldset>)}
                  <button type="button" disabled={values.featureItems.length >= 20} onClick={() => change("featureItems", [...values.featureItems, { id: makeKey(), name: "", description: "" }])}>기능 추가</button>
                </> : (
                  <textarea aria-label={sections[key].label} value={values[key]} maxLength={sections[key].limit} rows={4} onChange={(event) => change(key, event.target.value)} />
                )}
              </section>
            ))}
          </div>
        </details>

        <details className={`${styles.panel} glass-edge glass-medium radius-panel`} id={detailsId}>
          <summary>링크·기간 추가 <span>{linkCount ? `${linkCount}개 작성됨` : "선택"}</span></summary>
          <div className={styles.foldBody}>
            {(["githubUrl", "demoUrl"] as const).map((key) => (
              <label key={key}>{key === "githubUrl" ? "GitHub URL" : "배포 URL"}
                <input type="url" value={values[key]} maxLength={500} onChange={(event) => change(key, event.target.value)} />
                {errorFor(key)}
              </label>
            ))}
            {!shown.includes("role") && <label>담당 역할
              <textarea value={values.role} maxLength={500} rows={2} onChange={(event) => change("role", event.target.value)} />
            </label>}
            {shown.includes("role") && <p>담당 역할은 ‘상세 내용 추가’의 ‘내 기여’에서 편집할 수 있습니다.</p>}
            <div className={styles.row}>
              {(["startedAt", "endedAt"] as const).map((key) => <label key={key}>
                {key === "startedAt" ? "개발 시작일" : "개발 종료일"}
                <input type="date" value={values[key]} onChange={(event) => change(key, event.target.value)} />
                {errorFor(key)}
              </label>)}
            </div>
            {(project?.period || values.period) && <label>기존 개발 기간 설명
              <input value={values.period} maxLength={80} onChange={(event) => change("period", event.target.value)} />
            </label>}
            <label>진행 상태 <select value={values.status} onChange={(event) => change("status", event.target.value as EditorValues["status"])}>
              <option value="">선택 안 함</option>
              {Object.entries(projectStatusLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
          </div>
        </details>

        <footer className={`${styles.panel} glass-edge glass-medium radius-panel`}>
          <p aria-live="polite">
            {status === "saving" ? "저장 중"
              : status === "error" ? `저장 실패 · ${message}`
                : dirty ? "저장되지 않은 변경이 있습니다."
                  : savedAt ? `저장됨 · ${saveTime.format(savedAt)}` : "아직 변경한 내용이 없습니다."}
          </p>
          {published && <small>공개 프로젝트는 ‘변경사항 저장’을 눌렀을 때 방문자에게 반영됩니다.</small>}
          {uploadPending && <p role="status">이미지 업로드가 끝나면 저장할 수 있습니다.</p>}
          {uploadError && <p role="status">실패한 이미지를 다시 업로드하거나 제거해주세요.</p>}
          {!uploadPending && incompleteScreen && <p role="status">이름이나 설명을 작성한 화면에 이미지를 추가하거나 그 항목을 제거해주세요.</p>}
          {session === null && <p role="alert">작성 내용을 유지했습니다. <a href="/admin/login" target="_blank" rel="noreferrer">새 탭에서 로그인</a>한 후 다시 시도해주세요.</p>}
          <div className={styles.segments}>
            {!published && <button type="button" onClick={() => void save("draft")} disabled={status === "saving" || blocksSave || session === null}>임시저장</button>}
            <button className={styles.primary} type="button" onClick={() => void save("publish")} disabled={status === "saving" || blocksSave || session === null || (published && !dirty)}>
              {published ? "변경사항 저장" : "공개하기"}
            </button>
            {status === "error" && <button type="button" disabled={blocksSave || session === null} onClick={() => void save(lastIntent.current)}>재시도</button>}
          </div>
        </footer>
      </div>

      <aside className={styles.preview} aria-label="실시간 미리보기">
        <button className={styles.mobilePreview} aria-expanded={mobilePreview} type="button" onClick={() => setMobilePreview((open) => !open)}>미리보기</button>
        <div className={`${styles.previewBody} glass-edge glass-medium radius-panel`} data-open={mobilePreview}>
          <h2>실시간 미리보기</h2>
          <div className={styles.segments}>
            <button type="button" aria-pressed="true" onClick={() => dialog.current?.close()}>목록 카드</button>
            <button ref={opener} type="button" onClick={() => { dialog.current?.showModal(); close.current?.focus(); }}>상세 페이지</button>
          </div>
          {!preview.title && <p>이름을 입력하면 카드에 표시됩니다.</p>}
          <ProjectCard project={preview} preview />
        </div>
      </aside>
      <dialog ref={dialog} aria-label="상세 페이지 미리보기" className={`${styles.dialog} glass-edge glass-medium radius-card`} onClose={() => opener.current?.focus()}>
        <div className={styles.dialogBar}><strong>상세 페이지 미리보기</strong><button ref={close} type="button" onClick={() => dialog.current?.close()}>닫기</button></div>
        <ProjectDetailContent project={preview} preview />
      </dialog>
    </div>
  );
}
