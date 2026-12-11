"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap, ScrollTrigger, REDUCED } from "./gsap";

/*
  Lenis smooth scrolling for the landing page.
  Lenis keeps the browser's native scroll position, so sticky elements, anchors and the
  navbar's scroll listener keep working. It runs on GSAP's ticker so ScrollTrigger stays
  in sync with every frame. Off when the visitor prefers reduced motion.
*/
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia(REDUCED).matches) return;

    const lenis = new Lenis({
      lerp: 0.1,
      autoRaf: false,
      // In-page links (#product, #pricing) scroll smoothly and stop below the fixed navbar.
      anchors: { offset: -88 },
    });

    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, []);

  return null;
}
