"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./LiquidGlass.module.css";

/*
  Liquid glass surface layer.

  Put <LiquidGlass /> as the first child of any element that should look like glass.
  The parent needs `position: relative; z-index: 0;` and a border-radius; the layer
  fills it, inherits the radius, and sits behind the parent's content.

  How it works (after kube.io "Liquid Glass in the Browser: Refraction with CSS and SVG"):
  - In Chromium, the backdrop is bent at the edges by an SVG feDisplacementMap. The
    displacement map is generated for the exact element size: inside a bezel band
    along the rounded edge, each pixel samples the backdrop from further inward, so
    the edge acts like the rim of a convex lens. R/G hold the x/y offset, 128 = none.
  - Safari and Firefox cannot use an SVG filter as a backdrop-filter, so they get a
    plain blur. The rim light, sheen and tint (CSS) are the same in every browser.
*/

type LiquidGlassProps = {
  /** Width of the refracting band along the edge, in px. */
  bezel?: number;
  /** Maximum displacement in px (feDisplacementMap scale). */
  strength?: number;
  /** Extra frost after refraction, in px. Keep low so the glass stays clear. */
  frost?: number;
  className?: string;
};

function isChromium() {
  const uaData = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData;
  return !!uaData?.brands?.some((b) => /Chromium/i.test(b.brand));
}

function buildDisplacementMap(w: number, h: number, radius: number, bezel: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(w, h);
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(radius, hw, hh);

  // Signed distance to the rounded rectangle (negative inside).
  const sdf = (x: number, y: number) => {
    const qx = Math.abs(x - hw) - (hw - r);
    const qy = Math.abs(y - hh) - (hh - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const depth = -sdf(px, py);
      let dx = 0;
      let dy = 0;
      if (depth > 0 && depth < bezel) {
        // Inward normal from the distance-field gradient.
        let nx = -(sdf(px + 1, py) - sdf(px - 1, py));
        let ny = -(sdf(px, py + 1) - sdf(px, py - 1));
        const len = Math.hypot(nx, ny) || 1;
        nx /= len;
        ny /= len;
        // Squircle-like falloff: strongest at the rim, smooth to zero at the bezel's inner edge.
        const t = depth / bezel;
        const m = Math.pow(1 - t, 2.2);
        dx = nx * m;
        dy = ny * m;
      }
      const i = (y * w + x) * 4;
      img.data[i] = 128 + dx * 127;
      img.data[i + 1] = 128 + dy * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

export function LiquidGlass({ bezel = 22, strength = 38, frost = 1.5, className }: LiquidGlassProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const filterId = `grwu-lg-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [map, setMap] = useState<{ url: string; w: number; h: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !isChromium()) return;

    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const w = Math.round(el.offsetWidth);
        const h = Math.round(el.offsetHeight);
        if (w < 40 || h < 24) return setMap(null); // too small to refract; CSS glass only
        const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
        const band = Math.min(bezel, h / 2.5, w / 2.5);
        const url = buildDisplacementMap(w, h, radius, band);
        setMap(url ? { url, w, h } : null);
      });
    };

    const ro = new ResizeObserver(update);
    ro.observe(el);
    update();
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [bezel]);

  const refract = map
    ? `url(#${filterId}) blur(${frost}px) saturate(1.3) brightness(1.04)`
    : undefined;

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`${styles.layer} ${className ?? ""}`}
      style={refract ? { backdropFilter: refract, WebkitBackdropFilter: refract } : undefined}
    >
      {map && (
        <svg className={styles.defs} width="0" height="0" focusable="false">
          <filter
            id={filterId}
            x="0"
            y="0"
            width={map.w}
            height={map.h}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              href={map.url}
              x="0"
              y="0"
              width={map.w}
              height={map.h}
              preserveAspectRatio="none"
              result="map"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale={strength}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </svg>
      )}
    </span>
  );
}
