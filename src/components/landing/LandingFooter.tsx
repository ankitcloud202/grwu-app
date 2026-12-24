import Link from "next/link";
import { LandingBrand } from "./LandingBrand";
import styles from "./LandingFooter.module.css";

/* The site footer: one quiet line on Ink. Also used by the legal pages. */
export function LandingFooter() {
  return (
    <footer className={styles.footer}>
      <LandingBrand className={styles.brand} />
      <nav className={styles.links} aria-label="Footer">
        <Link href="/#how">How it works</Link>
        <Link href="/#pricing">Pricing</Link>
        <Link href="/sign-in">Sign in</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
        <a href="mailto:help@grwu.app">Help</a>
      </nav>
      <span>© 2026 GRWU</span>
    </footer>
  );
}
