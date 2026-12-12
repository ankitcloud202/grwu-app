"use client";

import { useEffect, useRef } from "react";
import styles from "./Logo.module.css";

/* How far the pupils may travel from the centre, in viewBox units (the tile is 520 wide). */
const EYE_REACH_X = 26;
const EYE_REACH_Y = 18;

type LogoMarkProps = {
  size?: number;
  className?: string;
  /** "onDark" (default) adds a faint white ring so the Sky Blue tile stands out on dark or blue backgrounds. */
  variant?: "onDark" | "onLight";
  /** Talk, hop and follow the mouse with its eyes. Defaults to true. Stops for reduced motion. */
  animated?: boolean;
  /**
   * Where the eyes look, as a direction (x and y from -1 to 1), instead of following the mouse.
   * null looks straight ahead. The live rehearsal uses it so the coach watches whoever speaks.
   */
  gaze?: { x: number; y: number } | null;
};

/*
  The GRWU mark: the parrot mascot, because parrots talk and GRWU is about speaking out loud.
  A vector copy of branding/mascot/grwu-parrot.png (candidate A2 from the ip-as-logo skill),
  split into parts so the beak can talk and the bird can hop. Its open eyes follow the mouse
  anywhere on the page (fine pointers only). Colours: branding/tokens.css.
  The viewBox crops the 1024 px master to the face, like an app icon: the body runs off the bottom.
*/
export function LogoMark({ size = 32, className, variant = "onDark", animated = true, gaze }: LogoMarkProps) {
  const eyes = useRef<SVGGElement>(null);
  const steered = gaze !== undefined;
  const gx = gaze?.x ?? 0;
  const gy = gaze?.y ?? 0;

  // Steered eyes: look in the given direction.
  useEffect(() => {
    const el = eyes.current;
    if (!el || !steered) return;
    el.style.transform = gx || gy ? `translate(${gx * EYE_REACH_X}px, ${gy * EYE_REACH_Y}px)` : "";
  }, [steered, gx, gy]);

  // The eyes look toward the pointer: offset by direction, eased by distance (a mouse far away
  // gets the full reach). One rAF per frame at most; back to centre when the pointer leaves.
  useEffect(() => {
    const el = eyes.current;
    if (!animated || steered || !el) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let px = 0;
    let py = 0;
    const apply = () => {
      frame = 0;
      const box = el.ownerSVGElement?.getBoundingClientRect();
      if (!box) return;
      const dx = px - (box.left + box.width / 2);
      const dy = py - (box.top + box.height * 0.6);
      const dist = Math.hypot(dx, dy) || 1;
      const pull = Math.min(1, dist / 160);
      el.style.transform = `translate(${(dx / dist) * EYE_REACH_X * pull}px, ${(dy / dist) * EYE_REACH_Y * pull}px)`;
    };
    const move = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const reset = () => {
      el.style.transform = "";
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", reset);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", reset);
    };
  }, [animated, steered]);

  return (
    <svg
      viewBox="262 132 520 520"
      width={size}
      height={size}
      className={`${styles.mark} ${animated ? styles.animated : ""} ${className ?? ""}`}
      aria-hidden="true"
    >
      <rect x="262" y="132" width="520" height="520" fill="var(--grwu-parrot-bg)" />
      <ellipse className={styles.shadow} cx="518" cy="842" rx="250" ry="26" fill="var(--grwu-parrot-shadow)" />

      {/* Feet stay on the ground while the body hops. */}
      <g fill="none" stroke="var(--grwu-ink)" strokeWidth="18" strokeLinecap="round">
        <path d="M420 786 L418 846 M366 846 Q418 822 474 846" />
        <path d="M612 786 L614 846 M560 846 Q614 822 668 846" />
      </g>

      <g className={styles.bird}>
        {/* Crest, wings and body: one white silhouette. */}
        <g fill="var(--grwu-white)">
          <ellipse cx="540" cy="208" rx="26" ry="54" transform="rotate(32 540 208)" />
          <ellipse cx="584" cy="200" rx="20" ry="44" transform="rotate(64 584 200)" />
          <ellipse cx="246" cy="602" rx="34" ry="66" transform="rotate(16 246 602)" />
          <ellipse cx="796" cy="602" rx="32" ry="62" transform="rotate(-16 796 602)" />
          <ellipse cx="522" cy="526" rx="270" ry="300" />
        </g>

        {/* Face */}
        <ellipse cx="342" cy="496" rx="50" ry="38" fill="var(--grwu-parrot-cheek)" />
        <ellipse cx="704" cy="496" rx="50" ry="38" fill="var(--grwu-parrot-cheek)" />
        <g ref={eyes} className={styles.eyes} fill="var(--grwu-ink)">
          <circle cx="385" cy="446" r="30" />
          <circle cx="667" cy="446" r="30" />
        </g>

        {/* Beak: the mouth opens and the lower beak drops as it talks. */}
        <rect className={styles.mouth} x="482" y="452" width="80" height="28" rx="6" fill="var(--grwu-ink)" />
        <path
          className={styles.jaw}
          d="M482 478 L562 478 C560 500 544 516 522 516 C500 516 484 500 482 478 Z"
          fill="var(--grwu-parrot-beak)"
        />
        <path d="M480 456 C480 420 500 394 522 394 C544 394 564 420 564 456 Z" fill="var(--grwu-parrot-beak)" />
      </g>
      {variant === "onDark" && (
        <rect
          x="262"
          y="132"
          width="520"
          height="520"
          rx="120"
          fill="none"
          stroke="var(--grwu-white)"
          strokeOpacity="0.55"
          strokeWidth="30"
        />
      )}
    </svg>
  );
}
