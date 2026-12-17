import { TransitionLink } from "./PageTransition";
import styles from "./Header.module.css";

interface Props {
  current?: "home" | "about";
}

export default function Header({ current = "home" }: Props) {
  return (
    <header className={styles.header}>
      <TransitionLink href="/" className={styles.brand} aria-label="صنع بسحرك — الصفحة الرئيسية">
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
      </TransitionLink>
      <nav aria-label="القائمة الرئيسية" className={styles.nav}>
        <TransitionLink
          href="/#analyze"
          className={`${styles.link} ${current === "home" ? styles.active : ""}`}
          aria-current={current === "home" ? "page" : undefined}
        >
          تحليل تسجيل
        </TransitionLink>
        <TransitionLink
          href="/about"
          className={`${styles.link} ${current === "about" ? styles.active : ""}`}
          aria-current={current === "about" ? "page" : undefined}
        >
          عن المشروع
        </TransitionLink>
      </nav>
    </header>
  );
}
