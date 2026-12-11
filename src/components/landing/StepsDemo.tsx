"use client";

import { useRef, type ReactNode } from "react";
import { gsap, ScrollTrigger, SplitText, useGSAP, MOTION_OK } from "@/components/motion/gsap";
import styles from "./landing.module.css";

/*
  "How it works" cards, played one at a time so the eye always knows where to look.

  Desktop (cards in a row): while the section is on screen, one shimmer of light travels a
  single path. It enters card 01 from the left, runs a full lap around its border, sweeps over
  the top to the right edge, follows the connecting line (behind the cards) into card 02, laps
  it, and so on to card 03. Then it fades, pauses, and loops. When the shimmer enters a card,
  that step's number lights up and its mini preview plays; when it finishes the lap, the card
  keeps a soft glowing border until the loop starts again:

    01 brief      the chips pop in like a form being filled, and the deck chip shows an upload bar
    02 rehearse   the quote appears word by word while the voice bars move like speech
    03 readiness  the score counts up from the first run (64 → 82), then the "+18" badge pops in

  Stacked cards (tablet and phone): no line; each card lights up and plays as it scrolls into view.

  Targets are found by data attributes: data-step, data-step-num, data-chip, data-upload,
  data-voice, data-quote, data-score (with data-from), data-delta. With reduced motion or no
  JavaScript the cards show their final state and the line is drawn in full.
*/

function buildDemo(card: HTMLElement) {
  const q = gsap.utils.selector(card);
  const tl = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });

  // 01: chips fill in, then the deck uploads.
  const chips = q("[data-chip]");
  if (chips.length) {
    tl.from(chips, { y: 8, scale: 0.6, autoAlpha: 0, duration: 0.45, ease: "back.out(2.2)", stagger: 0.12 }, 0);
    const upload = q("[data-upload]");
    if (upload.length) {
      tl.fromTo(upload, { opacity: 1, scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: "power1.inOut" }, ">-0.1").to(upload, {
        opacity: 0,
        duration: 0.25,
      });
    }
  }

  // 02: the audience speaks. Words arrive in time with the moving bars.
  const quote = q("[data-quote]")[0];
  const bars = q("[data-voice] i") as HTMLElement[];
  if (quote) {
    const split = SplitText.create(quote, { type: "words" });
    const speak = split.words.length * 0.08 + 0.4;
    tl.add(() => bars.forEach((b) => (b.style.animation = "none")), 0)
      .from(split.words, { y: 6, autoAlpha: 0, duration: 0.35, stagger: 0.08 }, 0.05)
      .to(
        bars,
        {
          scaleY: "random(0.3, 1)",
          duration: 0.12,
          ease: "sine.inOut",
          repeat: Math.round(speak / 0.12),
          repeatRefresh: true,
          yoyo: true,
          stagger: { each: 0.03 },
          onComplete: () => {
            gsap.set(bars, { clearProps: "transform" });
            bars.forEach((b) => (b.style.animation = ""));
          },
        },
        0,
      );
  }

  // 03: the score climbs from the first run, then the gain pops in.
  const score = q("[data-score]")[0];
  if (score) {
    const from = Number(score.getAttribute("data-from") ?? 0);
    tl.from(score, { textContent: from, snap: { textContent: 1 }, duration: 1.4, ease: "power2.out" }, 0).from(
      q("[data-delta]"),
      { x: -8, scale: 0.6, autoAlpha: 0, duration: 0.5, ease: "back.out(2.5)" },
      1.15,
    );
  }

  // Render the start state now, so a card waiting for the dot shows an empty preview.
  tl.progress(0.0001).progress(0);
  return tl;
}

type Box = { x: number; y: number; w: number; h: number };

/** Builds the shimmer's path and the distance along it at which it enters each card. */
function buildPath(boxes: Box[], lineY: number, r: number) {
  let d = "";
  let length = 0;
  const entries: number[] = [];
  const laps: number[] = [];
  const arc = (Math.PI * r) / 2;

  boxes.forEach((b, i) => {
    const { x, y, w, h } = b;
    const up = lineY - (y + r); // from the line's height up to where the top-left corner starts
    if (i === 0) d += `M ${x} ${lineY} `;
    else {
      d += `L ${x} ${lineY} `;
      length += x - (boxes[i - 1].x + boxes[i - 1].w);
    }
    entries.push(length);

    // One full clockwise lap, starting and ending at the entry point on the left edge.
    d +=
      `L ${x} ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} L ${x + w - r} ${y} A ${r} ${r} 0 0 1 ${x + w} ${y + r} ` +
      `L ${x + w} ${y + h - r} A ${r} ${r} 0 0 1 ${x + w - r} ${y + h} L ${x + r} ${y + h} ` +
      `A ${r} ${r} 0 0 1 ${x} ${y + h - r} L ${x} ${lineY} `;
    length += 2 * (w + h) - 8 * r + 4 * arc;
    laps.push(length);

    // Then over the top to the exit point on the right edge, towards the next card.
    if (i < boxes.length - 1) {
      d += `L ${x} ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} L ${x + w - r} ${y} A ${r} ${r} 0 0 1 ${x + w} ${y + r} L ${x + w} ${lineY} `;
      length += up + arc + (w - 2 * r) + arc + up;
    }
  });

  return { d, length, entries, laps };
}

export function StepsDemo({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const wrap = ref.current;
      if (!wrap) return;
      const mm = gsap.matchMedia();

      mm.add(
        { row: `(min-width: 961px) and ${MOTION_OK}`, stacked: `(max-width: 960px) and ${MOTION_OK}` },
        (ctx) => {
          const { row } = ctx.conditions as { row: boolean; stacked: boolean };
          const cards = gsap.utils.toArray<HTMLElement>("[data-step]", wrap);
          const nums = cards.map((c) => c.querySelector<HTMLElement>("[data-step-num]"));
          const demos = cards.map(buildDemo);
          
          // Light every step up to `index` and highlight the card at `index` (-1 clears all).
          const light = (index: number) => {
            cards.forEach((card, i) => {
              nums[i]?.toggleAttribute("data-lit", i <= index);
              card.toggleAttribute("data-active", i === index);
            });
          };

          // The cards themselves rise in together when the section arrives; their previews wait.
          gsap.from(cards, {
            y: 32,
            autoAlpha: 0,
            duration: 0.8,
            ease: "power3.out",
            stagger: 0.1,
            clearProps: "transform",
            scrollTrigger: { trigger: wrap, start: "top 85%", once: true },
          });

          if (row) {
            const svg = wrap.querySelector<SVGSVGElement>("[data-comet]");
            const trails = gsap.utils.toArray<SVGPathElement>("[data-comet] path", wrap);
            const head = wrap.querySelector<SVGCircleElement>("[data-comet-head]");
            const track = wrap.querySelector<HTMLElement>("[data-flow]");
            if (!svg || !trails.length || !head || !track) return;

            // The shimmer's tail is a stack of faint dashes that all end at the head; shorter dashes
            // overlap more near the head, so the tail fades smoothly to nothing. A small glowing dot leads it.
            const TAIL = 110; // tail length in px
            const SPEED = 320; // px per second along the path: slow and even
            let total = 0;
            let entries: number[] = [];
            let laps: number[] = [];
            const pos = { at: 0 };

            const draw = () => {
              trails.forEach((path, i) => {
                const len = (TAIL * (i + 1)) / trails.length;
                path.style.strokeDasharray = `${len} ${total + len}`;
                path.style.strokeDashoffset = `${len - pos.at}`;
              });
              if (total > 0) {
                const p = trails[0].getPointAtLength(Math.min(Math.max(pos.at, 0), total));
                head.setAttribute("cx", `${p.x}`);
                head.setAttribute("cy", `${p.y}`);
              }
            };

            // Geometry from layout offsets (not affected by transforms). Each card's offsetParent is the wrapper.
            const build = () => {
              const boxes = cards.map((c) => ({ x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }));
              if (boxes.some((b) => b.w < 10)) return false;
              const n = nums[0]!;
              const lineY = boxes[0].y + n.offsetTop + n.offsetHeight / 2;
              const radius = parseFloat(getComputedStyle(cards[0]).borderTopLeftRadius) || 18;
              const path = buildPath(boxes, lineY, radius);
              total = path.length;
              entries = path.entries;
              laps = path.laps;
              svg.setAttribute("width", `${wrap.offsetWidth}`);
              svg.setAttribute("height", `${wrap.offsetHeight}`);
              trails.forEach((t) => t.setAttribute("d", path.d));
              const last = boxes[boxes.length - 1];
              gsap.set(track, { left: boxes[0].x, top: lineY - 1, width: last.x + last.w - boxes[0].x });
              draw();
              return true;
            };

            const loop = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 3.5 });
            const compose = () => {
              loop.clear();
              if (!build()) return;
              loop
                .call(() => {
                  light(-1);
                  cards.forEach((c) => c.removeAttribute("data-done"));
                  demos.forEach((d) => d.pause(0));
                  pos.at = 0;
                  draw();
                }, [], 0)
                .to(svg, { autoAlpha: 1, duration: 0.4 }, 0)
                .to(pos, { at: total, duration: total / SPEED, ease: "none", onUpdate: draw }, 0.2)
                .to(svg, { autoAlpha: 0, duration: 0.6 }, `>-0.4`);
              entries.forEach((at, i) => {
                loop.call(() => {
                  light(i);
                  demos[i].restart();
                }, [], 0.2 + at / SPEED);
                // When the shimmer finishes its lap, the card keeps a soft glowing border.
                loop.call(() => cards[i].setAttribute("data-done", ""), [], 0.2 + laps[i] / SPEED);
              });
            };
            compose();

            // A new layout means a new path: rebuild and start the walk again.
            const onResize = () => {
              const playing = loop.isActive() || !loop.paused();
              compose();
              loop.restart();
              if (!playing) loop.pause();
            };
            window.addEventListener("resize", onResize);

            ScrollTrigger.create({
              trigger: wrap,
              start: "top 70%",
              end: "bottom 15%",
              onEnter: () => (loop.progress() === 0 ? (compose(), loop.play()) : loop.play()),
              onEnterBack: () => loop.play(),
              onLeave: () => loop.pause(),
              onLeaveBack: () => loop.pause(),
            });

            return () => {
              window.removeEventListener("resize", onResize);
              cards.forEach((card, i) => {
                card.removeAttribute("data-active");
                card.removeAttribute("data-done");
                nums[i]?.removeAttribute("data-lit");
              });
              gsap.utils.toArray<HTMLElement>("[data-voice] i", wrap).forEach((b) => (b.style.animation = ""));
            };
          } else {
            // Stacked cards: each one lights up and plays when it scrolls into view.
            cards.forEach((card, i) => {
              ScrollTrigger.create({
                trigger: card,
                start: "top 75%",
                once: true,
                onEnter: () => {
                  light(i);
                  demos[i].play();
                },
              });
            });
          }

          return () => {
            cards.forEach((card, i) => {
              card.removeAttribute("data-active");
              nums[i]?.removeAttribute("data-lit");
            });
            gsap.utils.toArray<HTMLElement>("[data-voice] i", wrap).forEach((b) => (b.style.animation = ""));
          };
        },
      );
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={styles.stepsWrap}>
      <div className={styles.flow} aria-hidden="true" data-flow>
        <span className={styles.flowTrack} />
      </div>
      <svg className={styles.comet} aria-hidden="true" data-comet>
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} />
        ))}
        <circle className={styles.cometHead} r="2.25" data-comet-head />
      </svg>
      <ol className={className}>{children}</ol>
    </div>
  );
}
