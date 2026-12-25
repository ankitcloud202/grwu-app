"use client";

import { useRef } from "react";
import Image from "next/image";
import { AuthLink } from "@/components/home/AuthLink";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/components/motion/gsap";
import { useMeetingDay } from "./storyTime";
import styles from "./Surface.module.css";
import theme from "./theme.module.css";

/* The same condition as in the CSS. Without it this is a normal section with the whole room in view. */
const LIVE = `${MOTION_OK} and (scripting: enabled) and (min-height: 500px)`;
const NEAR = 2.2; // how far into the window the camera starts
const BAR_WHITE = 1.3; // closer than this, bright sky is behind the bar

/* Back out of the screen, into the same room, in the morning. */
export function Surface() {
  const section = useRef<HTMLElement>(null);
  const day = useMeetingDay();

  useGSAP(
    () => {
      const root = section.current!;
      const shot = root.querySelector<HTMLElement>("[data-shot]")!;
      const mm = gsap.matchMedia();
      mm.add(LIVE, () => {
        const camera = { t: 0 };
        let leaving = false;
        const draw = () => {
          const s = Math.exp(Math.log(NEAR) * (1 - camera.t));
          shot.style.transform = camera.t >= 1 ? "none" : `scale(${s})`;
          shot.style.willChange = camera.t > 0 && camera.t < 1 ? "transform" : "auto";
          const tone = leaving ? "night" : s > BAR_WHITE ? "day" : "photo";
          if (root.dataset.tone !== tone) root.dataset.tone = tone;
        };
        gsap
          .timeline({
            defaults: { ease: "none" },
            // From the moment it comes into view: the camera is already moving when the room arrives.
            scrollTrigger: { trigger: root, start: "top bottom", end: "bottom bottom", scrub: true, onRefresh: draw },
          })
          .to(camera, { t: 1, duration: 0.8, ease: "sine.inOut", onUpdate: draw }, 0)
          .from("[data-scrim]", { opacity: 0, duration: 0.2 }, 0.36)
          .from("[data-rise]", { autoAlpha: 0, y: 48, duration: 0.18, stagger: 0.05, ease: "power2.out" }, 0.42)
          .to({}, { duration: 0.01 }, 0.99);
        // A tall footer (on phones) moves the bright window up behind the bar: give the bar its Ink ground.
        const watch = (self: ScrollTrigger) => {
          leaving = self.scroll() - self.start > 0.14 * window.innerHeight;
          draw();
        };
        ScrollTrigger.create({ trigger: root, start: "bottom bottom", end: "bottom top", onUpdate: watch, onRefresh: watch });
        draw();
        return () => {
          shot.removeAttribute("style");
          root.dataset.tone = "night";
        };
      });
      return () => mm.revert();
    },
    { scope: section },
  );

  return (
    <section ref={section} id="start" className={styles.surface} data-at="2040" data-tone="night">
      <div className={styles.stage}>
        <div className={styles.shot} data-shot>
          <Image
            src="/landing/room-dawn.webp"
            alt="The same empty boardroom at sunrise, light across the table and the yellow chairs"
            fill
            sizes="max(100vw, 175vh)"
            className={styles.cover}
          />
        </div>
        <div className={styles.scrim} data-scrim />
        <div className={`${styles.copy} ${theme.pad}`}>
          <h2 className={theme.h1}>
            <span data-rise>{day}, 10:00.</span> <span data-rise>You are ready.</span>
          </h2>
          <div data-rise>
            <p className={theme.lead}>Your next big meeting is already in the calendar. Give it one evening.</p>
            <AuthLink href="/sign-up" signedInHref="/rehearsals/new" className={`${theme.btnWhite} ${styles.act}`}>
              Start a dry run
            </AuthLink>
          </div>
        </div>
      </div>
    </section>
  );
}
