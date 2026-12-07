"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import styles from "@/app/issues/issues.module.css";
import {
  defaultIssueFilters, ISSUE_PAGE_SIZE, ISSUE_QUERY_LIMIT, issueQueryString,
  issueSortOptions, issuesHref, normalizeIssueQuery, readIssueFilters,
  type IssueFilters as Filters,
} from "@/lib/issue-filters";
import type { IssueListResult } from "@/types/issue";
import IssueCard from "./IssueCard";
import IssueFilters, { type IssueProjectOption } from "./IssueFilters";
import IssueSkeleton from "./IssueSkeleton";

type Result = { key: string; scope: string; data?: IssueListResult };
const sortOptions = Object.entries(issueSortOptions);

function pageNumbers(page: number, count: number) {
  return [...new Set([1, page - 1, page, page + 1, count])]
    .filter((number) => number >= 1 && number <= count)
    .sort((a, b) => a - b);
}

export default function IssuesExplorer({ projects, admin }: { projects: IssueProjectOption[]; admin: boolean }) {
  const params = useSearchParams();
  const filters = readIssueFilters(params);
  if (filters.project && !projects.some(({ slug }) => slug === filters.project)) filters.project = "";
  const queryString = issueQueryString(filters);
  const scope = issueQueryString({ ...filters, page: 1 });
  const [retry, setRetry] = useState(0);
  const requestKey = `${queryString}:${retry}`;
  const [result, setResult] = useState<Result>();
  const current = result?.key === requestKey ? result : undefined;
  const data = current?.data;
  const loading = !current;
  const [draft, setDraft] = useState({ source: filters.q, value: filters.q });
  if (draft.source !== filters.q) setDraft({ source: filters.q, value: filters.q });
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const composing = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(`/api/issues?${queryString}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const payload: IssueListResult = await response.json();
        if (!controller.signal.aborted) setResult({ key: requestKey, scope, data: payload });
      } catch {
        if (!controller.signal.aborted) setResult({ key: requestKey, scope });
      }
    }

    void load();
    return () => controller.abort();
  }, [queryString, requestKey, scope]);

  useEffect(() => {
    function cancelSearch() {
      window.clearTimeout(timer.current);
    }
    window.addEventListener("popstate", cancelSearch);
    return () => {
      window.removeEventListener("popstate", cancelSearch);
      cancelSearch();
    };
  }, []);

  function navigate(change: Partial<Filters>) {
    const previous = readIssueFilters(new URLSearchParams(window.location.search));
    const next = { ...previous, page: 1, ...change };
    if (next.project && !projects.some(({ slug }) => slug === next.project)) next.project = "";
    const href = issuesHref(next);
    if (href !== window.location.pathname + window.location.search) window.history.pushState(null, "", href);
  }

  function scheduleSearch(value: string) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => navigate({ q: normalizeIssueQuery(value) }), 300);
  }

  function clearInput(change: Partial<Filters>) {
    window.clearTimeout(timer.current);
    composing.current = false;
    setDraft({ source: filters.q, value: "" });
    navigate(change);
  }

  const reset = () => clearInput(defaultIssueFilters);
  const previousTotal = loading && result?.scope === scope ? result.data?.total : undefined;
  const pageCount = Math.ceil((data?.total ?? previousTotal ?? 0) / ISSUE_PAGE_SIZE);
  const page = data?.page ?? (filters.page <= pageCount ? filters.page : 1);
  const pages = pageNumbers(page, pageCount);
  const projectTitles = new Map(projects.map(({ slug, title }) => [slug, title]));

  return (
    <>
      <div className={`${styles.search} glass-edge glass-strong radius-pill`} role="search" aria-label="개발 기록">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none"><circle cx="10.8" cy="10.8" r="6.2" stroke="currentColor" strokeWidth="1.7" /><path d="m15.5 15.5 4.2 4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        <input
          aria-label="개발 기록 검색"
          autoComplete="off" data-glass="off"
          maxLength={ISSUE_QUERY_LIMIT}
          onChange={(event) => {
            const value = event.target.value;
            setDraft({ source: filters.q, value });
            if (!composing.current && !(event.nativeEvent as InputEvent).isComposing) scheduleSearch(value);
          }}
          onCompositionStart={() => {
            composing.current = true;
            window.clearTimeout(timer.current);
          }}
          onCompositionEnd={(event) => {
            composing.current = false;
            const value = event.currentTarget.value;
            setDraft({ source: filters.q, value });
            scheduleSearch(value);
          }}
          placeholder="제목, 기술, 본문으로 검색"
          ref={inputRef}
          type="search"
          value={draft.source === filters.q ? draft.value : filters.q}
        />
        {draft.value && <button aria-label="검색어 지우기" onClick={() => {
          clearInput({ q: "" });
          inputRef.current?.focus();
        }} type="button">×</button>}
      </div>

      <IssueFilters filters={filters} onChange={navigate} projects={projects} />

      <div className={styles.resultsBar}>
        <p aria-live="polite" aria-atomic="true">
          {loading ? "기록을 불러오는 중" : data ? `총 ${data.total.toLocaleString("ko-KR")}개의 기록` : "조회 실패"}
        </p>
        <div className={styles.resultControls}>
          <select className="glass-control" aria-label="개발 기록 정렬" value={filters.sort} onChange={(event) => navigate({ sort: event.target.value as Filters["sort"] })}>
            {sortOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <button type="button" onClick={reset}>필터 초기화</button>
        </div>
      </div>

      <section aria-label="개발 기록 목록" aria-busy={loading}>
        {loading ? <IssueSkeleton /> : !data ? (
          <div className={`${styles.feedback} glass-frame glass-medium`}>
            <p role="alert">개발 기록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.</p>
            <button type="button" onClick={() => setRetry((value) => value + 1)}>다시 시도</button>
          </div>
        ) : data.total === 0 ? (
          <div className={`${styles.feedback} glass-frame glass-medium`}>
            <p>{data.hasPublishedIssues ? "조건에 맞는 기록이 없습니다." : "아직 등록된 개발 기록이 없습니다."}</p>
            {data.hasPublishedIssues && <button type="button" onClick={reset}>필터 초기화</button>}
          </div>
        ) : (
          <ul className={styles.list}>
            {data.items.map((issue) => (
              <li key={issue.slug}>
                <IssueCard
                  issue={issue}
                  projectTitle={projectTitles.get(issue.projectSlug) ?? ""}
                  href={issuesHref({ ...filters, page }, `/issues/${encodeURIComponent(issue.slug)}`)}
                  admin={admin}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {pageCount > 1 && (
        <nav className={styles.pagination} aria-label="개발 기록 페이지">
          <button type="button" disabled={page === 1} onClick={() => navigate({ page: page - 1 })}>이전</button>
          {pages.map((number, index) => (
            <span className={styles.pageGroup} key={number}>
              {index > 0 && number > pages[index - 1] + 1 && <span aria-hidden="true">…</span>}
              <button aria-current={number === page ? "page" : undefined} aria-label={`${number} 페이지`} type="button" onClick={() => navigate({ page: number })}>
                {number}
              </button>
            </span>
          ))}
          <button type="button" disabled={page === pageCount} onClick={() => navigate({ page: page + 1 })}>다음</button>
        </nav>
      )}
    </>
  );
}
