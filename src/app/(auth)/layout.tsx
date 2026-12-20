import Link from "next/link";
import { Question } from "@phosphor-icons/react/ssr";
import { LogoMark } from "@/components/brand/Logo";
import { AuthSwitch } from "@/components/auth/AuthSwitch";
import { AuthVisual } from "@/components/auth/AuthVisual";
import { SignedInRedirect } from "@/components/auth/SignedInRedirect";
import styles from "./auth.module.css";

/* Split layout for sign-in and sign-up: white form column on the left, animated brand panel on the right. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={styles.shell}>
      <SignedInRedirect />
      <div className={styles.formSide}>
        <header className={styles.top}>
          <Link className={styles.logo} href="/" aria-label="GRWU home">
            <LogoMark variant="onLight" />
            GRWU
          </Link>
          <a className={styles.help} href="mailto:help@grwu.app">
            <Question size={20} aria-hidden="true" />
            Help
          </a>
        </header>

        <main className={styles.main}>{children}</main>

        <footer className={styles.foot}>
          <span>© 2026 GRWU</span>
          <span className={styles.footLinks}>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
          </span>
        </footer>
      </div>

      <aside className={styles.visualSide} aria-label="GRWU rehearsal preview">
        <AuthVisual />
        <div className={styles.visualTop}>
          <AuthSwitch />
        </div>
      </aside>
    </div>
  );
}
