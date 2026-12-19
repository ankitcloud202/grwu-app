"use client";

import { gsap, ScrollTrigger, SplitText, useGSAP, MOTION_OK, REDUCED, releaseMotionGate } from "./gsap";

/*
  Motion for the landing hero (GSAP + ScrollTrigger + SplitText). It finds its targets by
  data attributes inside the element marked `data-hero`:

    data-anim="title"        headline, revealed line by line
    data-anim="cta"          the main button, rises and fades in
    data-anim="card"         the rehearsal card dock (white frame + glass card), slides in from the right
    data-anim-item           parts of the card, fade in one after another
    data-count               numbers that count up from 0
    data-wave                waveform bars, faster while the card is hovered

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
        // fromTo with an explicit end: a "from" that runs twice (React dev effects) would record a
        // half-faded opacity as its end. clearProps gives the CSS hover lift its transform back.
        tl.fromTo(
          q('[data-anim="cta"]'),
          { y: 8, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.6, ease: "power2.out", clearProps: "transform" },
          0.55,
        )
          // Explicit ends everywhere, for the same reason: a "from" run twice records a mid-slide card as its end.
          .fromTo(card ?? [], { xPercent: 115 }, { xPercent: 0, duration: 1.2 }, 0.2)
          .fromTo(q("[data-anim-item]"), { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.1 }, 0.6);
        // 2. Readiness scores count up from 0 to the number in the markup (kept on the element for re-runs).
        (q("[data-count]") as HTMLElement[]).forEach((el, i) => {
          el.dataset.countTo ??= el.textContent ?? "0";
          tl.fromTo(
            el,
            { textContent: 0 },
            { textContent: Number(el.dataset.countTo), snap: { textContent: 1 }, duration: 1.2, ease: "power2.out" },
            0.75 + i * 0.15,
          );
        });
      });
      document.fonts.ready.then(play);

      // 3. Scroll depth: the copy lifts away as the page scrolls.
      // Explicit start values (fromTo), so a page reloaded while scrolled down still returns to 0 at the top.
      // The card has no scroll movement: moving it up slid it under the fixed navbar.
      const scroll = { trigger: hero, start: "top top", end: "bottom top", scrub: true };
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

      ScrollTrigger.refresh();

      return () => {
        card?.removeEventListener("mouseenter", fast);
        card?.removeEventListener("mouseleave", slow);
        bars.forEach((b) => (b.style.animation = ""));
        releaseMotionGate();
      };
    });
  });

  return null;
}
