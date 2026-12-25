"use client";

import { useRef, type CSSProperties } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";
import styles from "./RoomLights.module.css";

/*
  The room comes on. Until the photograph has arrived: a dim, blurred copy of it, small enough to be in
  the page itself. Then the evening comes up in the windows, the lamps over the table, and last the laptop.

  It lies on the photograph and only ever takes itself away, so the picture never waits for it: without
  JavaScript, with reduced motion or in a low window it is not there, and if the script never comes the CSS
  lifts it. `data-lights` is "wait" once the script has it, and "done" when it is over.
*/

/* room-night.webp without the laptop, blurred, at 48 by 27. Make it again if the photograph changes. */
const PREVIEW =
  "data:image/webp;base64,UklGRvoAAABXRUJQVlA4IO4AAABwBgCdASowABsAPrVOoEunJCMhqrgMAOAWiWYAnTKDNJiwAE0inH+uYFauIz3HMFk5P6HUk2gikuq1cAAA/vQl9CxcSKyGag0LdtQ52Gx9O58GLBIdIeV2Ks+lJ+irnl0DY7iY/7eOVq7euUSTxkmDagOur6ZBJMaclr/d4NCGCG17/lf6kTOOE2yxpSDgffYA2HKNjHJNRYfWnjPt8OtsWElVBYjwk1ExS5xjvqr0cGRPXE4b9f3okjQ0AsP0mLAxg8l2MLgcgQtpS7O7M92j9rfYuSkooCHn6qDc3+7uAAByIIhq4qvMijUZbwAA";

const HURRY = 5; // how much faster the rest goes once the visitor scrolls
const LIVE = `${MOTION_OK} and (scripting: enabled) and (min-height: 500px)`; // the same condition is in the CSS

const percent = (v: number) => `${v * 100}%`;

/** `ratio` is the photograph's shape; `screen` is the laptop's screen in it, as fractions. */
export function RoomLights({ ratio, screen }: { ratio: number; screen: { x: number; y: number; w: number; h: number } }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current!;
      const photo = el.parentElement!.querySelector("img")!;
      const mm = gsap.matchMedia();
      mm.add(LIVE, () => {
        if (el.dataset.lights === "done") return;
        const done = () => {
          el.dataset.lights = "done";
        };
        // Already on the way down (a reload, the Back button): nobody would see it.
        if (window.scrollY > 8) return done();
        el.dataset.lights = "wait";

        const light = (name: string) => el.querySelector(`[data-light="${name}"]`);
        const tl = gsap.timeline({ paused: true, onComplete: done });
        tl.to(light("preview"), { opacity: 0, duration: 0.9, ease: "sine.inOut" }, 0)
          .to(light("sky"), { opacity: 0, duration: 1.3, ease: "sine.inOut" }, 0)
          .to(light("table"), { opacity: 0, duration: 1.1, ease: "sine.inOut" }, 0.6)
          // A screen does not fade up like a lamp. It catches, then it is on.
          .to(light("laptop"), { opacity: 0.55, duration: 0.09, ease: "none" }, 1.55)
          .to(light("laptop"), { opacity: 0, duration: 0.4, ease: "power2.out" }, 1.71);

        let live = true;
        const start = () => {
          if (live) tl.play();
        };
        const hurry = () => {
          if (window.scrollY > 8) tl.timeScale(HURRY);
        };
        window.addEventListener("scroll", hurry, { passive: true });
        if (photo.complete && photo.naturalWidth) photo.decode().then(start, start);
        else photo.addEventListener("load", start, { once: true });

        return () => {
          live = false;
          window.removeEventListener("scroll", hurry);
          photo.removeEventListener("load", start);
        };
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  const place = {
    "--ratio": ratio,
    "--x": percent(screen.x),
    "--y": percent(screen.y),
    "--w": percent(screen.w),
    "--h": percent(screen.h),
  } as CSSProperties;

  return (
    <div ref={root} className={styles.lights} aria-hidden="true">
      <div className={styles.picture} style={place}>
        <div className={styles.preview} data-light="preview" style={{ backgroundImage: `url("${PREVIEW}")` }} />
        <div className={styles.laptop} data-light="laptop" />
        <div className={styles.table} data-light="table" />
        <div className={styles.sky} data-light="sky" />
      </div>
    </div>
  );
}
