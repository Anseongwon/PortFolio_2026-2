import { categoryLabels, difficultyLabels, issueCategoryOptions, issueDifficulties, type IssueFilters as Filters } from "@/lib/issue-filters";
import styles from "@/app/issues/issues.module.css";

export type IssueProjectOption = { slug: string; title: string };

export default function IssueFilters({ filters, projects, onChange }: {
  filters: Filters;
  projects: IssueProjectOption[];
  onChange: (change: Partial<Filters>) => void;
}) {
  return (
    <div className={styles.filters}>
      <fieldset className={styles.difficulty} aria-describedby="issue-difficulty-note">
        <legend>해결 난이도</legend>
        <div className={styles.choices}>
          {(["", ...issueDifficulties] as const).map((difficulty) => (
            <button className="glass-control" aria-pressed={filters.difficulty === difficulty} key={difficulty} onClick={() => onChange({ difficulty })} type="button">
              {difficulty ? difficultyLabels[difficulty] : "전체"}
            </button>
          ))}
        </div>
        <p id="issue-difficulty-note">당시의 경험을 기준으로 한 개인적인 해결 난이도입니다.</p>
      </fieldset>
      <div className={styles.selects}>
        <select className="glass-control" aria-label="프로젝트" value={filters.project} onChange={(event) => onChange({ project: event.target.value })}>
          <option value="">전체 프로젝트</option>
          {projects.map(({ slug, title }) => <option key={slug} value={slug}>{title}</option>)}
        </select>
        <select className="glass-control" aria-label="문제 유형" value={filters.category} onChange={(event) => onChange({ category: event.target.value as Filters["category"] })}>
          <option value="">전체 유형</option>
          {issueCategoryOptions.map((category) => <option key={category} value={category}>{categoryLabels[category]}</option>)}
        </select>
      </div>
    </div>
  );
}
