"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { LiquidGlass } from "@/components/brand/LiquidGlass";
import { UserMenu, useProfile } from "@/components/auth/UserMenu";
import { APP_NAV } from "@/components/app/AppShell";
import styles from "./SiteNav.module.css";

const SCROLL_THRESHOLD = 24;

type Clip = { top: number; right: number; bottom: number; left: number };

/**
 * "dark" when the navbar's middle sits over a dark surface (marked with data-nav-tone="dark":
 * the hero and the final call-to-action panel), otherwise "light". On light surfaces the
 * text and logo switch to navy so they stay readable through the clear glass.
 */
function toneUnderNav(nav: HTMLElement | null): "dark" | "light" {
  if (!nav) return "dark";
  const r = nav.getBoundingClientRect();
  const y = r.top + r.height / 2;
  const x = r.left + r.width / 2;
  for (const el of document.querySelectorAll<HTMLElement>('[data-nav-tone="dark"]')) {
    const b = el.getBoundingClientRect();
    if (y >= b.top && y <= b.bottom && x >= b.left && x <= b.right) return "dark";
  }
  return "light";
}

/*
  Landing navbar.
  At the top of the page the glass sits only behind the link pill. When the user scrolls,
  that same glass grows out of the pill to fill the whole navbar, which becomes a floating
  rounded bar near the top of the page.

  One <LiquidGlass> layer covers the whole navbar. At rest it is clipped (clip-path) to the
  pill's box; scrolled, the clip opens to the whole rounded bar, so the pill's background "pours" into it.
*/
export function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [clip, setClip] = useState<Clip | null>(null);
  const [tone, setTone] = useState<"dark" | "light">("dark");
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLElement>(null);
  const profile = useProfile();

  useEffect(() => {
    // React skips the re-render when a value is unchanged, so this is cheap on every scroll event.
    const update = () => {
      setScrolled(window.scrollY > SCROLL_THRESHOLD);
      setTone(toneUnderNav(navRef.current));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    // The navbar moves while it animates; check the tone again once it settles.
    const nav = navRef.current;
    nav?.addEventListener("transitionend", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      nav?.removeEventListener("transitionend", update);
    };
  }, []);

  // Measure the pill's box inside the navbar at rest. That is where the glass starts from.
  useEffect(() => {
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!nav || !pill || scrolled) return;

    const measure = () => {
      if (window.scrollY > SCROLL_THRESHOLD) return;
      const w = nav.offsetWidth;
      const h = nav.offsetHeight;
      if (!pill.offsetWidth) {
        // Pill hidden (phones): start from a point in the middle, so the glass grows from there.
        setClip({ top: h / 2, right: w / 2, bottom: h / 2, left: w / 2 });
        return;
      }
      setClip({
        top: pill.offsetTop,
        left: pill.offsetLeft,
        right: w - (pill.offsetLeft + pill.offsetWidth),
        bottom: h - (pill.offsetTop + pill.offsetHeight),
      });
    };

    // Wait for the navbar to finish animating back before measuring.
    const t = window.setTimeout(measure, 560);
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
    };
    // The links change once we know whether the user is signed in, so measure again then.
  }, [scrolled, profile]);

  const vars = clip
    ? ({
        "--clip-t": `${clip.top}px`,
        "--clip-r": `${clip.right}px`,
        "--clip-b": `${clip.bottom}px`,
        "--clip-l": `${clip.left}px`,
      } as CSSProperties)
    : undefined;

  return (
    <header ref={navRef} className={styles.nav} data-scrolled={scrolled} data-tone={tone} data-ready={!!clip} style={vars}>
      <LiquidGlass className={styles.bar} bezel={16} strength={28} frost={6} />
      <Link className={styles.logo} href="/" aria-label="GRWU home">
        <LogoMark variant={tone === "light" ? "onLight" : "onDark"} />
        GRWU
      </Link>
      {/* Signed in: the same links as inside the app. Signed out (or still checking): the page sections. */}
      <nav ref={pillRef} className={styles.pillNav} aria-label="Main">
        {profile ? (
          APP_NAV.map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))
        ) : (
          <>
            <Link href="/" aria-current="page">Home</Link>
            <Link href="#product">Product</Link>
            <Link href="#teams">For teams</Link>
            <Link href="#pricing">Pricing</Link>
          </>
        )}
      </nav>
      <div className={styles.actions}>
        {profile ? (
          <UserMenu
            profile={profile}
            afterSignOut="/"
            signOutClassName={`${styles.btn} ${styles.btnGlass}`}
            signOutBackdrop={<LiquidGlass bezel={12} strength={20} />}
            compactSignOut
          />
        ) : profile === null ? (
          <>
            <Link className={`${styles.btn} ${styles.btnGlass}`} href="/sign-in">
              <LiquidGlass bezel={12} strength={20} />
              Sign in
            </Link>
            <Link className={`${styles.btn} ${styles.btnLight}`} href="/sign-up">
              Get started
            </Link>
          </>
        ) : null}
      </div>
    </header>
  );
}
