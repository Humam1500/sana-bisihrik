import styles from "./Header.module.css";

export default function Header() {
  return (
    <header className={styles.header}>
      <a href="#" className={styles.brand} aria-label="صنع بسحرك — الصفحة الرئيسية">
        <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle
            cx="20"
            cy="20"
            r="11"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="2 3"
          />
          <circle cx="20" cy="20" r="3" fill="currentColor" />
        </svg>
        <span className={styles.name}>صنع بسحرك</span>
      </a>
      <nav aria-label="القائمة الرئيسية" className={styles.nav}>
        <a href="#analyze" className={styles.link}>
          تحليل تسجيل
        </a>
        <a href="#about" className={`${styles.link} ${styles.muted}`}>
          عن المشروع
        </a>
      </nav>
    </header>
  );
}
