"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { SpecularButton } from "@/components/brand/SpecularButton";
import { useProfile } from "@/components/auth/UserMenu";
import styles from "@/app/page.module.css";

/*
  The hero's main button: a solid Ink pill with a line of light on its edge that follows the
  mouse (SpecularButton). "Start a dry run" slides to "Get it done & dusted" on hover. The
  label area hugs the visible label: both widths are measured into --w-a and --w-b, and the
  width eases between them, so the arrow always sits right after the text.
*/
export function HeroCta() {
  const swap = useRef<HTMLSpanElement>(null);
  // A signed-in user starts a new rehearsal; a visitor signs up first.
  const signedIn = !!useProfile();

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
    <SpecularButton
      href={signedIn ? "/rehearsals/new" : "/sign-up"}
      size="md"
      radius={999}
      tint="var(--grwu-ink)"
      tintOpacity={1}
      textColor="var(--grwu-white)"
      lineColor="var(--grwu-white)"
      baseColor="var(--grwu-slate)"
      intensity={1}
      idleIntensity={0.35}
      shineSize={10}
      shineFade={34}
      thickness={1.2}
      glow={1}
      followMouse
      proximity={250}
      className={`${styles.btn} ${styles.heroBtn}`}
      data-anim="cta"
      aria-label="Start a dry run"
    >
      <span ref={swap} className={styles.swap} aria-hidden="true">
        <span>Start a dry run</span>
        <span>Get it done &amp; dusted</span>
      </span>
      <ArrowRight className={styles.pushArrow} size={18} weight="bold" aria-hidden="true" />
    </SpecularButton>
  );
}
