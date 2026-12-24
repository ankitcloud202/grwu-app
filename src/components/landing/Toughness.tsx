"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Play, Stop } from "@phosphor-icons/react";
import { gsap, useGSAP, MOTION_OK, REDUCED } from "@/components/motion/gsap";
import { Reveal, whenSeen } from "@/components/motion/Reveal";
import { useVoice } from "./useVoice";
import { VOICES, type VoiceId } from "./voices";
import theme from "./theme.module.css";
import styles from "./Toughness.module.css";

/* The same three levels, in the same words, as the rehearsal composer. */
const LEVELS: { name: string; id: VoiceId; note: string }[] = [
  { name: "Friendly", id: "tough-0", note: "Patient and warm. Good for a first run." },
  { name: "Balanced", id: "tough-2", note: "Fair and professional. Asks follow-ups." },
  { name: "Tough", id: "tough-3", note: "Sceptical. Pushes back and interrupts." },
];
const START = 1;
const LAST = LEVELS.length - 1;
const THUMB = 48; /* px, the same as --thumb in the CSS */

export function Toughness() {
  const [level, setLevel] = useState(START);
  const root = useRef<HTMLElement>(null);
  const line = useRef<SVGSVGElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const quote = useRef<HTMLQuoteElement>(null);
  /* One state for the slider and the line. at: position between the levels. wake: 0 is a flat line. talk: 1 while the clip plays. */
  const live = useRef({ at: START, wake: 1, talk: 0, loud: 0, phase: 0, past: new Array<number>(RIPPLE).fill(0) });
  const dragging = useRef(false);
  const aim = useRef(START); /* where the pointer last was, between the levels */
  const now = LEVELS[level];

  const { playing, toggle } = useVoice({
    onFrame(loudness, _progress, word) {
      live.current.loud = loudness;
      live.current.talk += (1 - live.current.talk) * 0.12;
      const words = quote.current?.querySelectorAll("[data-active] span");
      words?.forEach((w, i) => w.toggleAttribute("data-said", i <= word));
    },
    onEnd() {
      live.current.loud = 0;
      gsap.to(live.current, { talk: 0, duration: 0.9, ease: "power2.out", overwrite: "auto" });
      quote.current?.querySelectorAll("[data-said]").forEach((w) => w.removeAttribute("data-said"));
    },
  });

  /* Moves the thumb, its fill and the line to live.at. */
  const place = () => {
    const x = (live.current.at / LAST) * 100;
    if (thumb.current) thumb.current.style.transform = `translateX(${x}%)`;
    if (fill.current) fill.current.style.transform = `translateX(${x - 100}%)`;
  };
  const glide = (to: number, duration: number) => {
    gsap.killTweensOf(live.current, "at");
    if (window.matchMedia(REDUCED).matches) {
      live.current.at = to;
      place();
      if (line.current) draw(line.current, live.current);
      return;
    }
    gsap.to(live.current, { at: to, duration, ease: "power3.out", onUpdate: place });
  };
  const choose = (n: number) => {
    if (n === level) return;
    if (playing) toggle(playing);
    setLevel(n);
  };

  const hear = () => {
    gsap.killTweensOf(live.current, "talk");
    toggle(now.id);
  };

  /* The native input keeps the value, the keyboard and the screen reader. While the pointer is down, the thumb follows it between the levels. */
  const follow = (e: PointerEvent<HTMLInputElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = gsap.utils.clamp(0, LAST, ((e.clientX - box.left - THUMB / 2) / (box.width - THUMB)) * LAST);
    aim.current = at;
    glide(at, 0.22);
    choose(Math.round(at));
  };
  const settle = () => {
    if (!dragging.current) return;
    dragging.current = false;
    glide(Math.round(aim.current), 0.6);
  };
  useEffect(() => {
    if (!dragging.current) glide(level, 0.6);
  }, [level]); // eslint-disable-line react-hooks/exhaustive-deps

  useGSAP(
    () => {
      const svg = line.current!;
      gsap.matchMedia().add(MOTION_OK, () => {
        const state = live.current;
        let owed = 0;
        const loop = (_time: number, ms: number) => {
          // Counted in 60ths of a second, so the line moves at one speed on every display.
          const steps = Math.min(4, ms / 16.67);
          state.phase += steps;
          for (owed += steps; owed >= 1; owed--) {
            state.past.pop();
            state.past.unshift(state.past[0] + (state.loud - state.past[0]) * 0.4);
          }
          draw(svg, state);
        };
        // Only while the line is on screen.
        const watch = new IntersectionObserver(([e]) => (e.isIntersecting ? gsap.ticker.add(loop) : gsap.ticker.remove(loop)));
        watch.observe(svg);
        let forget: (() => void) | undefined;
        // The line is flat until you reach it, then it starts to speak.
        if (svg.getBoundingClientRect().top > window.innerHeight) {
          state.wake = 0;
          forget = whenSeen(svg, 0.78, () => gsap.to(state, { wake: 1, duration: 1.6, ease: "power2.inOut" }));
        }
        return () => {
          watch.disconnect();
          forget?.();
          gsap.ticker.remove(loop);
          state.wake = 1;
        };
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="tough" data-at="1385" data-tone="day" className={`${theme.pad} ${theme.screen} ${styles.tough}`}>
      <Reveal as="header" className={styles.head}>
        <h2 className={theme.h2}>How hard should they push?</h2>
        <p className={theme.lead}>Slide it. This is the same CFO, asking about the same slide.</p>
      </Reveal>

      <svg ref={line} className={styles.line} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
        {REST.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </svg>

      <div className={styles.answer}>
        <div>
          <p className={styles.who}>CFO</p>
          <blockquote ref={quote} className={styles.quote} data-playing={!!playing || undefined}>
            <Swap items={LEVELS.map((l) => VOICES[l.id].text)} active={level} />
          </blockquote>
        </div>
        <div className={styles.side}>
          <p className={theme.lead}>
            <Swap items={LEVELS.map((l) => l.note)} active={level} />
          </p>
          <button type="button" className={`${theme.btnInk} ${styles.hear}`} onClick={hear} aria-label={`${playing ? "Stop" : "Hear it"}: the CFO, ${now.name.toLowerCase()}`}>
            {playing ? <Stop size={16} weight="fill" aria-hidden="true" /> : <Play size={16} weight="fill" aria-hidden="true" />}
            {playing ? "Stop" : "Hear it"}
          </button>
        </div>
      </div>

      <div className={styles.dial}>
        <input
          type="range"
          min={0}
          max={LAST}
          step={1}
          value={level}
          aria-label="How hard the audience pushes"
          aria-valuetext={`${now.name}. ${now.note} The CFO asks: ${VOICES[now.id].text}`}
          onChange={(e) => choose(+e.target.value)}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            dragging.current = true;
            aim.current = level;
            // A finger may be about to scroll the page: wait for it to move sideways or lift.
            if (e.pointerType !== "touch") follow(e);
          }}
          onPointerMove={(e) => dragging.current && follow(e)}
          onPointerUp={(e) => {
            if (dragging.current) follow(e);
            settle();
          }}
          onPointerCancel={settle}
          onLostPointerCapture={settle}
        />
        <span className={styles.track} aria-hidden="true">
          <span ref={fill} className={styles.fill} style={{ transform: `translateX(${((START / LAST) * 100 - 100).toFixed(3)}%)` }} />
        </span>
        <span ref={thumb} className={styles.rail} style={{ transform: `translateX(${((START / LAST) * 100).toFixed(3)}%)` }} aria-hidden="true">
          <span className={styles.thumb} />
        </span>
        <span className={styles.names} aria-hidden="true">
          {LEVELS.map((l, i) => (
            <span key={l.name} data-on={i === level || undefined}>
              {l.name}
            </span>
          ))}
        </span>
      </div>
    </section>
  );
}

/*
  Texts that take turns in one place. All of them are laid out in the same grid cell, so the place is
  always as tall as the longest one. Words leave upwards and arrive from below; a quick change of mind
  carries on from wherever the words are.
*/
function Swap({ items, active }: { items: string[]; active: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const was = useRef(active);

  useGSAP(
    () => {
      const before = was.current;
      was.current = active;
      if (before === active || window.matchMedia(REDUCED).matches) return;
      Array.from(ref.current!.children).forEach((text, n) => {
        const words = Array.from(text.children) as HTMLElement[];
        const moving = words.some((w) => w.style.opacity !== "");
        if (n === active) {
          if (!moving) gsap.set(words, { opacity: 0, y: "0.35em" });
          gsap.to(words, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", delay: moving ? 0 : 0.14, stagger: 0.03, overwrite: true, clearProps: "opacity,transform,translate,rotate,scale" });
        } else if (n === before || moving) {
          if (!moving) gsap.set(words, { opacity: 1 });
          gsap.to(words, { opacity: 0, y: "-0.22em", duration: 0.22, ease: "power1.out", stagger: 0.008, overwrite: true, clearProps: "opacity,transform,translate,rotate,scale" });
        }
      });
    },
    { dependencies: [active], scope: ref },
  );

  return (
    <span ref={ref} className={styles.swap}>
      {items.map((text, n) => (
        <span key={n} data-active={n === active || undefined} aria-hidden={n !== active}>
          {text.split(" ").map((w, i) => (
            <span key={i}>{w} </span>
          ))}
        </span>
      ))}
    </span>
  );
}

/* The line. Three strokes of the same voice, the last two a little behind. */
const WIDTH = 1200;
const HEIGHT = 200;
const POINTS = 600;
const RIPPLE = 84; /* 60ths of a second of loudness between the middle of the line and its ends */

type Live = { at: number; wake: number; talk: number; phase: number; past: number[] };

/* A wave that is round when sharp is near 0 and a triangle when it is 1. */
const peak = (x: number, sharp: number) => Math.asin(Math.sin(x) * sharp) / Math.asin(sharp);

function stroke({ at, wake, talk, phase, past }: Live, echo: number) {
  const edge = Math.min(1, Math.max(0, at / LAST));
  const time = phase - echo * 9;
  const sharp = 0.3 + 0.7 * edge ** 2;
  const grain = edge ** 3 * 0.42;
  let d = "";
  let lastX = 0;
  let lastY = 0;
  for (let i = 0; i <= POINTS; i++) {
    const x = i / POINTS;
    const smooth = Math.sin(x * 21 - time * 0.03) * 0.72 + Math.sin(x * 8 + time * 0.017) * 0.28;
    const rough =
      peak(x * (90 + 115 * edge) - time * 0.1, sharp) * (0.6 + 0.4 * Math.sin(x * 43 + time * 0.04)) +
      peak(x * 61 + time * 0.06, sharp) * 0.4 +
      peak(x * 390 + time * 0.13, sharp) * grain;
    const rest = 0.42 + 0.4 * edge;
    // While the CFO speaks, the loudness leaves from the middle and travels to both ends.
    const ago = Math.abs(x - 0.5) * 2 * (RIPPLE - 1.001);
    const a = Math.floor(ago);
    const heard = 0.06 + 1.15 * (past[a] + (past[a + 1] - past[a]) * (ago - a));
    const size = Math.sin(x * Math.PI) ** 0.8 * (rest + (heard - rest) * talk) * wake * (1 - echo * 0.24);
    const y = HEIGHT / 2 + (smooth * (1 - edge) + rough * edge) * size * HEIGHT * 0.46;
    // Curves through the middle of each pair of points, so the line has no corners of its own.
    const px = i * (WIDTH / POINTS);
    d += i ? `Q${lastX} ${lastY.toFixed(1)} ${lastX + WIDTH / POINTS / 2} ${((lastY + y) / 2).toFixed(1)}` : `M0 ${y.toFixed(1)}`;
    lastX = px;
    lastY = y;
  }
  return `${d}L${WIDTH} ${lastY.toFixed(1)}`;
}
function draw(svg: SVGSVGElement, state: Live) {
  for (let i = 0; i < svg.children.length; i++) svg.children[i].setAttribute("d", stroke(state, svg.children.length - 1 - i));
}
/* Drawn on the server too, so the line is there with no JavaScript. The last one is on top. */
const REST = [2, 1, 0].map((echo) => stroke({ at: START, wake: 1, talk: 0, phase: 0, past: new Array(RIPPLE).fill(0) }, echo));
