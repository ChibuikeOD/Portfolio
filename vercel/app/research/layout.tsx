import Link from "next/link";
import styles from "./research.module.css";

export default function ResearchLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.site}>
      <a className={styles.skip} href="#research-content">Skip to content</a>
      <header className={styles.header}>
        <div className={styles.inner}>
          <Link href="/research" className={styles.wordmark}>Chib Odibeli</Link>
          <nav aria-label="Main navigation">
            <Link href="/research">Research</Link>
            <Link href="/portfolio">Portfolio <span aria-hidden="true">↗</span></Link>
          </nav>
        </div>
      </header>
      <main id="research-content" className={styles.main}>{children}</main>
      <footer className={styles.footer}>
        <div className={styles.inner}>
          <span>Chib Odibeli · Research notebook</span>
          <a href="https://github.com/ChibuikeOD">GitHub <span aria-hidden="true">↗</span></a>
        </div>
      </footer>
    </div>
  );
}
