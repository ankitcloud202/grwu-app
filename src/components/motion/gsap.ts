"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

// Register every GSAP plugin once, in one place. Import gsap and the plugins from here.
gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

export { gsap, ScrollTrigger, SplitText, useGSAP };

export const REDUCED = "(prefers-reduced-motion: reduce)";
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/** Removes the class that hides animated hero parts before GSAP takes over (see globals.css). */
export function releaseMotionGate() {
  document.documentElement.classList.remove("motion-pending");
}
