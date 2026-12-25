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
  const wave = useRef<SVGSVGElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const quote = useRef<HTMLQuoteElement>(null);
  /* One state for the slider and the voice. at: position between the levels. wake: 0 is a row of dots. heard: how much of the clip has played. */
  const live = useRef<Live>({ at: START, wake: 1, talk: 0, loud: 0, phase: 0, heard: 0 });
  const dragging = useRef(false);
  const aim = useRef(START); /* where the pointer last was, between the levels */
  const now = LEVELS[level];

  const { playing, toggle } = useVoice({
    onFrame(loudness, progress, word) {
      const state = live.current;
      state.heard = progress;
      state.loud += (loudness - state.loud) * 0.3;
      state.talk += (1 - state.talk) * 0.12;
      // With reduced motion nothing else draws. The bars still say how far the clip is.
      if (wave.current && window.matchMedia(REDUCED).matches) draw(wave.current, { ...state, talk: 0 });
      const words = quote.current?.querySelectorAll("[data-active] span");
      words?.forEach((w, i) => w.toggleAttribute("data-said", i <= word));
    },
    onEnd() {
      gsap.to(live.current, { talk: 0, duration: 0.9, ease: "power2.out", overwrite: "auto" });
      quote.current?.querySelectorAll("[data-said]").forEach((w) => w.removeAttribute("data-said"));
    },
  });

  /* Moves the thumb, its fill and the voice to live.at. */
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
      if (wave.current) draw(wave.current, live.current);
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
      const svg = wave.current!;
      const state = live.current;
      // As many bars as there is room for.
      const fit = new ResizeObserver(() => draw(svg, state));
      fit.observe(svg);
      gsap.matchMedia().add(MOTION_OK, () => {
        const loop = (_time: number, ms: number) => {
          // Counted in 60ths of a second, so it moves at one speed on every display.
          state.phase += Math.min(4, ms / 16.67);
          draw(svg, state);
        };
        // Only while the voice is on screen.
        const watch = new IntersectionObserver(([e]) => (e.isIntersecting ? gsap.ticker.add(loop) : gsap.ticker.remove(loop)));
        watch.observe(svg);
        let forget: (() => void) | undefined;
        // A row of dots until you reach it, then it starts to speak.
        if (svg.getBoundingClientRect().top > window.innerHeight) {
          state.wake = 0;
          forget = whenSeen(svg, 0.78, () => gsap.to(state, { wake: 1, duration: 1.3, ease: "none" }));
        }
        return () => {
          watch.disconnect();
          forget?.();
          gsap.ticker.remove(loop);
          state.wake = 1;
        };
      });
      return () => fit.disconnect();
    },
    { scope: root },
  );

  return (
    <section ref={root} id="tough" data-at="1385" data-tone="day" className={`${theme.pad} ${theme.screen} ${styles.tough}`}>
      <Reveal as="header" className={styles.head}>
        <h2 className={theme.h2}>How hard should they push?</h2>
        <p className={theme.lead}>Slide it. This is the same CFO, asking about the same slide.</p>
      </Reveal>

      <svg ref={wave} className={styles.wave} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" data-playing={!!playing || undefined} aria-hidden="true">
        <path d={REST} />
        <path />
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

/*
  The voice: the recording of each level, drawn as bars, from its first word to its last. Between two
  levels it is something of both, and a harder one is also a louder one. The first path has the bars still
  to come, the second the ones that were heard.
*/
const WIDTH = 1200;
const HEIGHT = 200;
const PITCH = 11; /* px from bar to bar, a little less on a phone */
const GAIN = [0.46, 0.72, 1];

type Live = { at: number; wake: number; talk: number; loud: number; phase: number; heard: number };

/* How loud a recording is at x (0 to 1), between its samples. */
function loudness(level: number, x: number) {
  const curve: number[] = VOICES[LEVELS[level].id].level;
  const at = x * (curve.length - 1);
  const i = Math.floor(at);
  return (curve[i] + ((curve[i + 1] ?? 0) - curve[i]) * (at - i)) * GAIN[level];
}
/* Neighbours are never quite the same height. Always the same for the same bar. */
const uneven = (i: number) => 0.74 + 0.26 * Math.abs(Math.sin(i * 12.9898));

function bars({ at, wake, talk, loud, phase, heard }: Live, count: number) {
  const low = Math.min(LAST - 1, Math.max(0, Math.floor(at)));
  const part = Math.min(1, Math.max(0, at - low));
  const paths = ["", ""];
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) / count;
    const own = loudness(low, x) * (1 - part) + loudness(low + 1, x) * part;
    const breath = 1 + 0.1 * Math.sin(x * 9 - phase * 0.035) * (1 - talk);
    // The word being said stands out from the others.
    const near = Math.exp(-(((x - heard) / 0.035) ** 2)) * loud * talk;
    // They get up one after the other, from the left.
    const up = 1 - (1 - Math.min(1, Math.max(0, wake * 1.7 - x * 0.7))) ** 3;
    const half = Math.min(1, own * uneven(i) * breath * (1 + 0.35 * near) + 0.06 * near) * up * HEIGHT * 0.47 + 0.01;
    const px = (x * WIDTH).toFixed(1);
    paths[x <= heard ? 1 : 0] += `M${px} ${(HEIGHT / 2 - half).toFixed(2)}V${(HEIGHT / 2 + half).toFixed(2)}`;
  }
  return paths;
}
function draw(svg: SVGSVGElement, state: Live) {
  const width = svg.clientWidth;
  const count = Math.round(width / (width < 600 ? PITCH * 0.62 : PITCH));
  bars(state, count).forEach((d, i) => svg.children[i].setAttribute("d", d));
}
/* Drawn on the server too, so the voice is there with no JavaScript. */
const REST = bars({ at: START, wake: 1, talk: 0, loud: 0, phase: 0, heard: 0 }, 64)[0];
