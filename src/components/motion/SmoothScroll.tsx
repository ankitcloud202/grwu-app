"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap, ScrollTrigger, MOTION_OK } from "./gsap";

let active: Lenis | null = null;

type ScrollOptions = {
  offset?: number;
  onDone?: () => void;
  /** Take this many seconds, whatever the visitor's wheel or finger does meanwhile. `haltScroll` or another one of these ends it. */
  seconds?: number;
  ease?: (t: number) => number;
};

/** Scrolls to an element or a position: smoothly through Lenis, or at once with reduced motion. */
export function scrollToTarget(target: HTMLElement | number, { offset = 0, onDone, seconds, ease }: ScrollOptions = {}) {
  if (active) {
    const own = seconds ? { duration: seconds, easing: ease, lock: true, force: true } : {};
    active.scrollTo(target, { offset, onComplete: () => onDone?.(), ...own });
    return;
  }
  const y = typeof target === "number" ? target : target.getBoundingClientRect().top + window.scrollY;
  window.scrollTo(0, y + offset);
  onDone?.();
}

/** Ends a scroll of ours where it is. */
export function haltScroll() {
  active?.reset();
}

/*
  Lenis smooth scrolling for the landing page.
  Lenis keeps the browser's native scroll position, so sticky elements, anchors and scroll listeners
  keep working. It runs on GSAP's ticker so ScrollTrigger stays in sync with every frame.
  Off when the visitor prefers reduced motion.
*/
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

export function SmoothScroll() {
  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add(MOTION_OK, () => {
      const lenis = new Lenis({ lerp: 0.1, autoRaf: false, anchors: true });
      active = lenis;

      lenis.on("scroll", ScrollTrigger.update);
      const tick = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      // While Lenis is still gliding after a wheel it would undo a native keyboard scroll: end the glide first.
      const onKey = (e: KeyboardEvent) => {
        if (e.defaultPrevented || !SCROLL_KEYS.has(e.key) || !lenis.isScrolling) return;
        lenis.stop();
        lenis.start();
      };
      window.addEventListener("keydown", onKey);

      return () => {
        active = null;
        window.removeEventListener("keydown", onKey);
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
      };
    });

    return () => mm.revert();
  }, []);

  return null;
}
