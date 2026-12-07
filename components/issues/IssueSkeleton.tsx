import styles from "@/app/issues/issues.module.css";

export default function IssueSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">개발 기록을 불러오는 중입니다.</span>
      <div className={styles.list} aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div className={`${styles.skeleton} glass-frame glass-medium`} key={item}><span /><span /><span /></div>
        ))}
      </div>
    </div>
  );
}
