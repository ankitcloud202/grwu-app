import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/Logo";
import styles from "./status.module.css";

/*
  A full-page message for the moments with no page to show: an unknown address (not-found.tsx)
  or an error nobody caught (error.tsx). One calm sentence and one or two ways forward.
*/
export function StatusPage({ code, title, children, actions }: { code: string; title: ReactNode; children: ReactNode; actions: ReactNode }) {
  return (
    <main className={styles.page}>
      <LogoMark variant="onLight" />
      <span className={styles.code}>{code}</span>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.lead}>{children}</p>
      <div className={styles.actions}>{actions}</div>
    </main>
  );
}

export { styles as statusStyles };
