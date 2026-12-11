"use client";

import { useRef, type ReactNode } from "react";
import { gsap, useGSAP, MOTION_OK } from "@/components/motion/gsap";

type RevealProps = {
  as?: "div" | "ul" | "ol" | "section";
  className?: string;
  children: ReactNode;
};

/*
  Lifts and fades its children into view, one after another, when the user scrolls to them
  (GSAP ScrollTrigger). Children stay visible with no JavaScript, with reduced motion, or
  when the block is already on screen at load. Children appear in their DOM order.
*/
export function Reveal({ as: Tag = "div", className, children }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
        gsap.from(el.children, {
          y: 24,
          autoAlpha: 0,
          duration: 0.8,
          ease: "power3.out",
          stagger: 0.09,
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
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
