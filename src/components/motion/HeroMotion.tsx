"use client";

import { gsap, ScrollTrigger, SplitText, useGSAP, MOTION_OK, REDUCED, releaseMotionGate } from "./gsap";

/*
  Motion for the landing hero (GSAP + ScrollTrigger + SplitText). It finds its targets by
  data attributes inside the element marked `data-hero`:

    data-anim="title"        headline, revealed line by line
    data-anim="cta"          plain button, rises and fades in
    data-anim="cta-glass"    glass button, rises in (no opacity, see below)
    data-anim="card"         the rehearsal card dock (white frame + glass card), slides in from the right
    data-anim-item           parts of the card, fade in one after another
    data-count               numbers that count up from 0
    data-wave                waveform bars, faster while the card is hovered
    data-pulse               the pink dot on the main button
    data-magnetic            buttons that lean toward the cursor

  Glass rule: never animate opacity, filter or clip-path on a glass surface or its ancestors
  (it breaks the backdrop). Glass parts move with transforms only and appear by visibility.
*/
export function HeroMotion() {
  useGSAP((_, contextSafe) => {
    const hero = document.querySelector<HTMLElement>("[data-hero]");
    if (!hero || !contextSafe) {
      releaseMotionGate();
      return;
    }
    const q = gsap.utils.selector(hero);
    const mm = gsap.matchMedia();

    mm.add(REDUCED, () => releaseMotionGate());

    mm.add(MOTION_OK, () => {
      const card = q('[data-anim="card"]')[0] as HTMLElement | undefined;
      const glassBtn = q('[data-anim="cta-glass"]');

      // 1. Load sequence, settled in about 1.4s. Starts when the fonts are ready so lines split correctly.
      const play = contextSafe(() => {
        gsap.set(q("[data-anim]"), { visibility: "visible" });
        releaseMotionGate();

        SplitText.create(q('[data-anim="title"]'), {
          type: "lines",
          mask: "lines",
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.lines, { yPercent: 105, duration: 1, ease: "expo.out", stagger: 0.09, delay: 0.1 }),
        });

        const tl = gsap.timeline({ defaults: { ease: "expo.out", duration: 0.9 } });
        tl.from(q('[data-anim="cta"]'), { y: 20, autoAlpha: 0 }, 0.45)
          .set(glassBtn, { visibility: "hidden" }, 0)
          .set(glassBtn, { visibility: "visible" }, 0.53)
          .from(glassBtn, { y: 20 }, 0.53)
          .from(card ?? [], { xPercent: 115, duration: 1.2 }, 0.2)
          .from(q("[data-anim-item]"), { y: 16, autoAlpha: 0, duration: 0.7, stagger: 0.1 }, 0.6)
          // 2. Readiness scores count up from 0.
          .from(q("[data-count]"), { textContent: 0, snap: { textContent: 1 }, duration: 1.2, ease: "power2.out", stagger: 0.15 }, 0.75);
      });
      document.fonts.ready.then(play);

      // 3. Scroll depth: the picture moves slower than the page and the copy lifts away.
      // Explicit start values (fromTo), so a page reloaded while scrolled down still returns to 0 at the top.
      // The card has no scroll movement: moving it up slid it under the fixed navbar.
      const scroll = { trigger: hero, start: "top top", end: "bottom top", scrub: true };
      gsap.fromTo(q("[data-hero-art]"), { yPercent: 0 }, { yPercent: 10, ease: "none", scrollTrigger: scroll });
      gsap.fromTo(q("[data-hero-copy]"), { y: 0 }, { y: -70, ease: "none", scrollTrigger: scroll });

      // 4. Waveform: idles slowly, talks faster while the card is hovered.
      const bars = q("[data-wave] i") as HTMLElement[];
      bars.forEach((b) => (b.style.animation = "none"));
      const talk = gsap.timeline({ repeat: -1, yoyo: true });
      bars.forEach((b, i) => {
        talk.to(b, { scaleY: 0.35, duration: 0.45, ease: "sine.inOut", repeat: 1, yoyo: true }, i * 0.12);
      });
      const fast = contextSafe(() => gsap.to(talk, { timeScale: 2.6, duration: 0.3 }));
      const slow = contextSafe(() => gsap.to(talk, { timeScale: 1, duration: 0.6 }));
      card?.addEventListener("mouseenter", fast);
      card?.addEventListener("mouseleave", slow);

      // 5. The pink "record" dot pulses.
      gsap.to(q("[data-pulse]"), { scale: 1.35, duration: 0.9, ease: "sine.inOut", repeat: -1, yoyo: true });

      // 6. Buttons lean toward the cursor (mouse and trackpad only).
      const cleanups: (() => void)[] = [];
      if (window.matchMedia("(pointer: fine)").matches) {
        (q("[data-magnetic]") as HTMLElement[]).forEach((btn) => {
          const xTo = gsap.quickTo(btn, "x", { duration: 0.4, ease: "power3.out" });
          const yTo = gsap.quickTo(btn, "y", { duration: 0.4, ease: "power3.out" });
          const move = (e: MouseEvent) => {
            const r = btn.getBoundingClientRect();
            xTo((e.clientX - r.left - r.width / 2) * 0.25);
            yTo((e.clientY - r.top - r.height / 2) * 0.35);
          };
          const leave = () => {
            xTo(0);
            yTo(0);
          };
          btn.addEventListener("mousemove", move);
          btn.addEventListener("mouseleave", leave);
          cleanups.push(() => {
            btn.removeEventListener("mousemove", move);
            btn.removeEventListener("mouseleave", leave);
          });
        });
      }

      ScrollTrigger.refresh();

      return () => {
        card?.removeEventListener("mouseenter", fast);
        card?.removeEventListener("mouseleave", slow);
        cleanups.forEach((fn) => fn());
        bars.forEach((b) => (b.style.animation = ""));
        releaseMotionGate();
      };
    });
  });

  return null;
}
