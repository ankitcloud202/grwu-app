"use client";

import { useEffect, useRef } from "react";
import styles from "./ParrotPeek.module.css";

/*
  The GRWU parrot peeking over an edge: it rises, looks left, looks right, ducks down,
  stays hidden for about four seconds, and repeats (9s loop, ParrotPeek.module.css).
  Same drawing as the logo (Logo.tsx), with open eyes: it looks around by moving only its eyes.
  Place it in a positioned parent, just before the element it hides behind; the window
  clips the bird, so it disappears completely when it ducks.
  stopped: once true, it ducks from wherever it is and stays hidden. No more peeks.
  outlined: a soft outline around the white bird, for light backgrounds where it would vanish.
*/

/* Crest and body: one white silhouette. */
const silhouette = (
  <>
    <ellipse cx="540" cy="208" rx="26" ry="54" transform="rotate(32 540 208)" />
    <ellipse cx="584" cy="200" rx="20" ry="44" transform="rotate(64 584 200)" />
    <ellipse cx="522" cy="526" rx="270" ry="300" />
  </>
);

type Props = { className?: string; stopped?: boolean; outlined?: boolean };

export function ParrotPeek({ className, stopped = false, outlined = false }: Props) {
  const head = useRef<SVGSVGElement>(null);
  const eyes = useRef<SVGGElement>(null);

  useEffect(() => {
    const el = head.current;
    if (!el || !stopped) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Start from where the loop is now, so it ducks smoothly instead of vanishing.
    const now = getComputedStyle(el).transform;
    const duck = el.animate([{ transform: now === "none" ? "translateY(0)" : now }, { transform: "translateY(105%)" }], {
      duration: calm ? 0 : 380,
      easing: "cubic-bezier(0.4, 0, 1, 1)",
      fill: "forwards",
    });
    let live = true;
    duck.finished
      .then(() => {
        if (!live) return;
        // Hidden for good: end the loop, then drop the duck animation.
        el.style.animation = "none";
        el.style.transform = "translateY(105%)";
        if (eyes.current) eyes.current.style.animation = "none";
        duck.cancel();
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [stopped]);

  return (
    <span className={`${styles.window} ${className ?? ""}`} aria-hidden="true">
      <svg ref={head} className={styles.head} viewBox="262 150 520 440">
        {/* The outline is the same shapes, stroked, under the white fill: only the outer edge shows. */}
        {outlined && <g className={styles.outline}>{silhouette}</g>}
        <g fill="var(--grwu-white)">{silhouette}</g>
        <ellipse cx="350" cy="492" rx="50" ry="38" fill="var(--grwu-parrot-cheek)" />
        <ellipse cx="694" cy="492" rx="50" ry="38" fill="var(--grwu-parrot-cheek)" />
        {/* Only the eyes move when it looks around. */}
        <g ref={eyes} className={styles.eyes} fill="var(--grwu-ink)">
          <circle cx="392" cy="432" r="24" />
          <circle cx="652" cy="432" r="24" />
        </g>
        <path d="M480 470 C480 432 500 404 522 404 C544 404 564 432 564 470 C564 494 546 514 522 514 C498 514 480 494 480 470 Z" fill="var(--grwu-parrot-beak)" />
      </svg>
    </span>
  );
}
