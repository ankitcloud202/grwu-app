"use client";

import { useEffect, useRef } from "react";

/*
  Signature hero background: a deep blue field with soft Sky Blue light drifting through it.
  No bright centre and no second hue: the copy and the card carry the picture. Hot Pink
  stays for the live dot in the card. Brand colors come from the CSS tokens; the deep-blue
  base gradient stops below are part of the art only.
*/
const BASE_TOP = "#1F7FC4";
const BASE_MID = "#123A8C";
const BASE_BOTTOM = "#0A1240";

export function HeroArt({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const css = getComputedStyle(document.documentElement);
    const SKY = css.getPropertyValue("--grwu-sky").trim() || "#0090C6";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scale = 0.5; // render at half size: the CSS blur hides it
    let w = 0;
    let h = 0;
    let frame = 0;
    let last = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width * scale));
      h = Math.max(1, Math.round(r.height * scale));
      canvas.width = w;
      canvas.height = h;
    };

    const blob = (x: number, y: number, r: number, color: string, alpha: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    };

    const draw = (t: number) => {
      const bg = ctx.createLinearGradient(0, 0, w * 0.4, h);
      bg.addColorStop(0, BASE_TOP);
      bg.addColorStop(0.55, BASE_MID);
      bg.addColorStop(1, BASE_BOTTOM);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const k = t * 0.00018;
      const m = Math.min(w, h);
      blob(w * (0.18 + Math.sin(k) * 0.04), h * 0.28, m * 0.8, SKY, 0.55);
      blob(w * (0.85 + Math.cos(k * 0.8) * 0.03), h * 0.2, m * 0.6, SKY, 0.4);
      blob(w * (0.42 + Math.cos(k * 1.1) * 0.05), h * (0.78 + Math.sin(k) * 0.03), m * 0.7, BASE_MID, 0.9);
      blob(w * 0.95, h * 0.85, m * 0.5, SKY, 0.3);
    };

    const loop = (t: number) => {
      if (t - last > 33) {
        draw(t);
        last = t;
      }
      frame = requestAnimationFrame(loop);
    };

    const onResize = () => {
      resize();
      draw(performance.now());
    };

    resize();
    draw(0);
    window.addEventListener("resize", onResize);
    if (!reduce) frame = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" data-hero-art />;
}
