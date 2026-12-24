import type { ReactNode } from "react";
import Link from "next/link";
import { LandingBrand } from "@/components/landing/LandingBrand";
import { LandingFooter } from "@/components/landing/LandingFooter";
import styles from "./legal.module.css";

type LegalPageProps = {
  eyebrow: string;
  title: ReactNode;
  lead: string;
  updated: string;
  children: ReactNode;
};

/* The frame for Terms and Privacy: a small top bar, one reading column, the site footer. */
export function LegalPage({ eyebrow, title, lead, updated, children }: LegalPageProps) {
  return (
    <main className={styles.page}>
      <div className={styles.rail}>
        <div className={styles.top}>
          <LandingBrand />
          <Link className={styles.back} href="/">
            Back to home
          </Link>
        </div>
        <article className={styles.article}>
          <div className={styles.eyebrow}>
            {eyebrow} · Last updated {updated}
          </div>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.lead}>{lead}</p>
          <p className={styles.note}>
            This is a plain-English draft for the GRWU pilot. It has not yet been reviewed by a lawyer, and it will be
            updated before paid plans start.
          </p>
          {children}
        </article>
      </div>
      <LandingFooter />
    </main>
  );
}
