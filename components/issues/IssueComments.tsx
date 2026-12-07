"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { formatIssueDate, ISSUE_NICKNAME_LIMIT, ISSUE_SUGGESTION_LIMIT } from "@/lib/issue-filters";
import type { IssueComment, IssueCommentPage, IssueReview } from "@/types/issue";
import styles from "@/app/issues/issues.module.css";

const reviewLabels: Record<IssueReview, string> = { unverified: "미검증", reviewed: "검토함", applied: "직접 적용함" };
const emptyFields = { nickname: "", content: "", reference: "" };

export default function IssueComments({ slug }: { slug: string }) {
  const endpoint = `/api/issues/${slug}/comments`;
  const [page, setPage] = useState<IssueCommentPage>();
  const [admin, setAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState(emptyFields);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const [reply, setReply] = useState({ id: "", content: "" });
  const loadController = useRef<AbortController | null>(null);
  const busy = useRef(false);
  const nicknameInput = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  const load = useCallback(async (cursor?: string) => {
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    try {
      const response = await fetch(endpoint + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""), { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error();
      const data: IssueCommentPage & { admin: boolean } = await response.json();
      if (controller.signal.aborted) return;
      setAdmin(data.admin);
      setPage((current) => ({
        total: data.total, next: data.next,
        items: cursor && current ? [
          ...current.items.filter(({ hidden }) => data.admin || !hidden),
          ...data.items.filter(({ id }) => !current.items.some((item) => item.id === id)),
        ] : data.items,
      }));
      setLoadError(false);
    } catch {
      if (!controller.signal.aborted) setLoadError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => { window.clearTimeout(timer); loadController.current?.abort(); };
  }, [load]);

  useEffect(() => { if (open) nicknameInput.current?.focus(); }, [open]);

  async function mutate(method: "POST" | "PATCH", data: object) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setFailure("");
    setNotice("");
    setErrors({});
    try {
      const response = await fetch(endpoint, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      const result: { message?: string; errors?: Record<string, string>; comment?: IssueComment } = await response.json();
      if (!response.ok) {
        setErrors(result.errors ?? {});
        setFailure(result.message || "저장하지 못했습니다.");
        if (response.status === 401) {
          setAdmin(false);
          setPage((current) => current && ({ ...current, items: current.items.filter(({ hidden }) => !hidden) }));
        }
        return;
      }
      if (method === "POST") {
        setFields(emptyFields);
        setOpen(false);
        toggle.current?.focus();
        setNotice("조언을 남겼습니다.");
        await load();
      } else if (result.comment) {
        const updated = result.comment;
        setPage((current) => {
          if (!current) return current;
          const previous = current.items.find(({ id }) => id === updated.id);
          const delta = previous && previous.hidden !== updated.hidden ? (updated.hidden ? -1 : 1) : 0;
          return { ...current, total: current.total + delta, items: current.items.map((item) => item.id === updated.id ? updated : item) };
        });
        setReply({ id: "", content: "" });
        setNotice("댓글 관리를 저장했습니다.");
      }
    } catch {
      setFailure("저장하지 못했습니다. 입력을 유지했으니 다시 시도해주세요.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const website = new FormData(event.currentTarget).get("website");
    void mutate("POST", { ...fields, website });
  }

  function more() {
    setLoading(true);
    void load(page?.next ?? undefined);
  }

  return (
    <section className={styles.comments} aria-labelledby="issue-advice">
      <h2 id="issue-advice">조언하기 <small aria-live="polite">{page ? `${page.total}개` : ""}</small></h2>
      <p>다른 해결 방법이나 개선 의견이 있다면 남겨주세요.</p>
      <button ref={toggle} type="button" aria-expanded={open} aria-controls="issue-advice-form" onClick={() => setOpen(!open)}>{open ? "작성창 닫기" : "조언 남기기"}</button>
      {open && (
        <form className={`${styles.issueForm} glass-frame glass-medium radius-panel`} id="issue-advice-form" onSubmit={submit}>
          <p>댓글은 공개됩니다. 닉네임은 본인 인증된 이름이 아닙니다.</p>
          <label>닉네임 <input required ref={nicknameInput} maxLength={ISSUE_NICKNAME_LIMIT} value={fields.nickname}
            aria-invalid={Boolean(errors.nickname)} aria-describedby="advice-nickname-info"
            onChange={(event) => setFields({ ...fields, nickname: event.target.value })} /></label>
          <small id="advice-nickname-info">{fields.nickname.length}/{ISSUE_NICKNAME_LIMIT}자 · {ISSUE_NICKNAME_LIMIT - fields.nickname.length}자 남음 {errors.nickname}</small>
          <label>조언 내용 <textarea required rows={5} maxLength={ISSUE_SUGGESTION_LIMIT} value={fields.content}
            aria-invalid={Boolean(errors.content)} aria-describedby="advice-content-info"
            onChange={(event) => setFields({ ...fields, content: event.target.value })} /></label>
          <small id="advice-content-info">{fields.content.length}/{ISSUE_SUGGESTION_LIMIT}자 · {ISSUE_SUGGESTION_LIMIT - fields.content.length}자 남음 {errors.content}</small>
          <label>참고 링크 (선택) <input type="url" maxLength={500} value={fields.reference}
            aria-invalid={Boolean(errors.reference)} aria-describedby={errors.reference ? "advice-link-error" : undefined}
            onChange={(event) => setFields({ ...fields, reference: event.target.value })} /></label>
          {errors.reference && <small id="advice-link-error">{errors.reference}</small>}
          <label className={styles.honeypot} aria-hidden="true">웹사이트 <input name="website" autoComplete="off" data-glass="off" tabIndex={-1} /></label>
          <button disabled={pending} className={styles.primary} type="submit">{pending ? "등록 중…" : "조언 남기기"}</button>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
      {failure && <p role="alert" className={styles.fieldError}>{failure}</p>}
      {page?.items.length === 0 && !loading && !loadError && <p className={styles.quiet}>아직 조언이 없습니다. 첫 의견을 남겨보세요.</p>}
      {Boolean(page?.items.length) && (
        <ol className={styles.commentList}>
          {page?.items.map((comment) => (
            <li key={comment.id} className={`${styles.comment} glass-frame glass-medium radius-card`} data-hidden={comment.hidden}>
              <div className={styles.rowMeta}><strong>{comment.nickname}</strong>
                <time dateTime={comment.createdAt}>{formatIssueDate(comment.createdAt)}</time>
                <span>방문자 제안 · {reviewLabels[comment.review]}</span>
                {comment.hidden && <span>숨김</span>}
              </div>
              <p className={styles.commentText}>{comment.content}</p>
              {comment.reference && <a href={comment.reference} target="_blank" rel="noopener noreferrer">참고 링크</a>}
              {comment.reply && <div className={styles.reply}>
                <div className={styles.rowMeta}><strong>관리자</strong><time dateTime={comment.reply.createdAt}>{formatIssueDate(comment.reply.createdAt)}</time></div>
                <p className={styles.commentText}>{comment.reply.content}</p>
              </div>}
              {admin && <div className={styles.adminLinks}>
                <button type="button" disabled={pending || loading} onClick={() => setReply({ id: comment.id, content: comment.reply?.content ?? "" })}>{comment.reply ? "답장 수정" : "답장"}</button>
                <button type="button" disabled={pending || loading} onClick={() => void mutate("PATCH", { id: comment.id, action: comment.hidden ? "show" : "hide" })}>{comment.hidden ? "다시 공개" : "숨기기"}</button>
                <select aria-label={`${comment.nickname} 제안 검토 상태`} value={comment.review} disabled={pending || loading}
                  onChange={(event) => void mutate("PATCH", { id: comment.id, action: "review", review: event.target.value })}>
                  {Object.entries(reviewLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>}
              {admin && reply.id === comment.id && (
                <form className={`${styles.issueForm} glass-frame glass-medium radius-panel`} onSubmit={(event) => {
                  event.preventDefault();
                  void mutate("PATCH", { id: comment.id, action: "reply", content: reply.content });
                }}>
                  <label>관리자 답장 <textarea required rows={4} maxLength={ISSUE_SUGGESTION_LIMIT} value={reply.content}
                    onChange={(event) => setReply({ ...reply, content: event.target.value })} /></label>
                  <div className={styles.adminLinks}><button type="submit" disabled={pending || !reply.content.trim()}>답장 저장</button>
                    <button type="button" disabled={pending} onClick={() => setReply({ id: "", content: "" })}>취소</button></div>
                </form>
              )}
            </li>
          ))}
        </ol>
      )}
      {loading && <p role="status">조언을 불러오는 중…</p>}
      {loadError && <p role="alert">조언을 불러오지 못했습니다. <button type="button" onClick={more}>다시 시도</button></p>}
      {!loadError && page?.next && <button type="button" disabled={loading || pending} onClick={more}>더 보기</button>}
    </section>
  );
}
