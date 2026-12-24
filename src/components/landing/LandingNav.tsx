"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { UserMenu, useProfile } from "@/components/auth/UserMenu";
import { APP_NAV } from "@/components/app/AppShell";
import { LandingBrand } from "./LandingBrand";
import styles from "./LandingNav.module.css";

/*
  The landing bar. The clock in the middle is the page's scroll position told as time: from
  Wednesday 21:40 at the top to Thursday 10:50 at the end.

  Sections tell it what to show with data attributes, read as they pass under the bar:
    data-at     minutes since Wednesday 00:00 where the section starts (the clock runs smoothly between sections)
    data-tone   "photo" (no ground, white text), "night" (Ink ground) or "day" (White ground)
  A pinned section can change its own data-tone while it plays.
*/
const clockText = (m: number) =>
  `${m >= 1440 ? "Thursday" : "Wednesday"} ${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function LandingNav() {
  const bar = useRef<HTMLElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const [tone, setTone] = useState("photo");
  const profile = useProfile();

  useEffect(() => {
    let queued = 0;
    const update = () => {
      queued = 0;
      const sections = [...document.querySelectorAll<HTMLElement>("[data-at]")];
      if (!sections.length || !bar.current) return;
      const line = bar.current.offsetHeight / 2;
      const tops = sections.map((s) => s.getBoundingClientRect().top);
      const i = Math.max(0, tops.findLastIndex((t) => t <= line));
      const from = Number(sections[i].dataset.at);
      const to = Number(sections[i + 1]?.dataset.at ?? from);
      const end = tops[i + 1] ?? sections[i].getBoundingClientRect().bottom;
      const p = Math.min(1, Math.max(0, (line - tops[i]) / Math.max(1, end - tops[i])));
      if (clock.current) clock.current.textContent = clockText(Math.round(from + (to - from) * p));
      setTone(sections[i].dataset.tone ?? "night");
    };
    const ask = () => {
      queued ||= requestAnimationFrame(update);
    };
    ask();
    // Pinned sections change their own tone: watch for that as well as for scrolling.
    const watch = new MutationObserver(ask);
    document.querySelectorAll("[data-at]").forEach((s) => watch.observe(s, { attributes: true, attributeFilter: ["data-tone", "data-at"] }));
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => {
      cancelAnimationFrame(queued);
      watch.disconnect();
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
    };
  }, []);

  return (
    <header ref={bar} className={styles.bar} data-tone={tone}>
      <div className={styles.start}>
        <LandingBrand className={styles.brand} />
        <nav className={styles.links} aria-label="Main">
          {profile ? (
            APP_NAV.map((n) => (
              <Link key={n.href} href={n.href}>
                {n.label}
              </Link>
            ))
          ) : (
            <>
              {/* Next links, not plain anchors: a bare #hash entry in the history is ignored by the router, so Back would stick. */}
              <Link href="/#how">How it works</Link>
              <Link href="/#tough">The audience</Link>
              <Link href="/#pricing">Pricing</Link>
            </>
          )}
        </nav>
      </div>
      {/* Decoration: the time of the story, not the real time. */}
      <span ref={clock} className={styles.clock} aria-hidden="true">
        Wednesday 21:40
      </span>
      <div className={styles.end}>
        {profile ? (
          <UserMenu profile={profile} afterSignOut="/" signOutClassName={styles.quiet} compactSignOut />
        ) : (
          <>
            <Link className={styles.signIn} href="/sign-in">
              Sign in
            </Link>
            <Link className={styles.cta} href="/sign-up">
              Start a dry run
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
