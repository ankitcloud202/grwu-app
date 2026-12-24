"use client";

import { useRef, type ReactNode } from "react";
import { gsap, useGSAP, MOTION_OK } from "@/components/motion/gsap";

type RevealProps = {
  as?: "div" | "header" | "ul" | "ol" | "dl" | "section";
  className?: string;
  children: ReactNode;
};

/*
  Runs once, when the top of an element rises past this share of the screen height, or has already gone
  above it. It asks the browser and not ScrollTrigger, whose saved positions go stale when something
  higher on the page changes height: hidden content must never wait for a position that moved.
*/
export function whenSeen(el: Element, at: number, run: () => void) {
  const watch = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      watch.disconnect();
      run();
    },
    { rootMargin: `1000000px 0px ${-Math.round((1 - at) * 100)}% 0px` },
  );
  watch.observe(el);
  return () => watch.disconnect();
}

/*
  Lifts and fades its children into view, one after another, when the visitor scrolls to them
  (GSAP). Children stay visible with no JavaScript, with reduced motion, or when the
  block is already on screen or above it at load. Children appear in their DOM order.
  It uses opacity and not visibility, so a control that has not appeared yet can still take keyboard focus.
*/
export function Reveal({ as: Tag = "div", className, children }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      gsap.matchMedia().add(MOTION_OK, () => {
        if (el.getBoundingClientRect().top < window.innerHeight) return;
        const enter = gsap.from(el.children, {
          paused: true,
          y: 28,
          opacity: 0,
          duration: 1,
          ease: "power3.out",
          stagger: 0.09,
          clearProps: "transform,translate,rotate,scale,opacity",
        });
        return whenSeen(el, 0.86, () => enter.play());
      });
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref as never} className={className}>
      {children}
    </Tag>
  );
}
