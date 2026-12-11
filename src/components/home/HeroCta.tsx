"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import styles from "@/app/page.module.css";

/*
  The hero's main button. "Start a dry run" slides to "Get it done & dusted" on hover.
  The label area hugs the visible label: both widths are measured into --w-a and --w-b, and the
  width eases between them, so the arrow always sits right after the text.
*/
export function HeroCta() {
  const swap = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = swap.current;
    if (!el) return;
    const [a, b] = Array.from(el.children) as HTMLElement[];
    const measure = () => {
      el.style.setProperty("--w-a", `${a.scrollWidth}px`);
      el.style.setProperty("--w-b", `${b.scrollWidth}px`);
    };
    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  return (
    <Link
      className={`${styles.btn} ${styles.btnLight} ${styles.push}`}
      href="/sign-up"
      data-anim="cta"
      aria-label="Start a dry run"
    >
      <span ref={swap} className={styles.swap} aria-hidden="true">
        <span>Start a dry run</span>
        <span>Get it done &amp; dusted</span>
      </span>
      <ArrowRight className={styles.pushArrow} size={18} weight="bold" aria-hidden="true" />
    </Link>
  );
}
