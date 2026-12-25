"use client";

import { useRef, type CSSProperties } from "react";
import Image from "next/image";
import { AuthLink } from "@/components/home/AuthLink";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/components/motion/gsap";
import { haltScroll, scrollToTarget } from "@/components/motion/SmoothScroll";
import { Film, filmTimeline } from "./Film";
import { FILM_SCENES } from "./FilmTimeline";
import { RoomLights } from "./RoomLights";
import styles from "./Descent.module.css";
import theme from "./theme.module.css";

/*
  The first screen, and the way into the product: the camera goes from the boardroom door to the
  laptop on the table, and the laptop's screen (the film) grows until it is the visitor's own screen.

  One sticky stage. The camera follows the scroll, and one gesture (a flick, a notch, a swipe, a key)
  is enough for the whole way: from there the page scrolls itself to the first scene (`fly`), and back up
  the same way. The film does not follow the scroll: each scene has a place to rest in it, one zone apart,
  and arriving plays it in real time. One gesture moves one scene, at once; when it is over the scroll
  glides to that scene's place. Below the film the page scrolls freely.
*/
const UNIT = 0.38; // one unit of the dive, in stage heights (--unit in the CSS)
const DIVE = 4; // the camera move, in units
const SCENES = FILM_SCENES.length; // --zone in the CSS is the scroll between the rests of two of them

/* The way in and the way back out, in seconds for all of it. */
const FLY_IN = 2.3;
const FLY_OUT = 1.7;
const flyEase = gsap.parseEase("sine.inOut");

/* A gesture. Pixels, or zones for LONG; seconds for the rest. */
const NUDGE = { wheel: 36, touch: 36, key: 16 }; // less than this is not meant (one notch is about 100, one arrow key 40)
const LONG = { wheel: 1.5, touch: 2, key: 1.5 }; // from here on it moves one scene more
const QUIET = 0.15; // no input for this long: glide to the rest
const PAUSE = 280; // no wheel for this many milliseconds: the next event is a new gesture
const SCROLL_KEYS = new Map([["ArrowUp", -1], ["PageUp", -1], ["ArrowDown", 1], ["PageDown", 1], [" ", 1]]);

type Gesture = {
  kind: "wheel" | "touch" | "key";
  /** Where it is or was last: in the dive, in the film, or on the way out at the bottom. */
  where: "above" | "in" | "below";
  /** The scene and the scroll it started from. */
  origin: number;
  anchor: number;
  /** How far the wheel or the finger has gone. */
  sum: number;
  dir: number;
  /** It came in from outside, and that was its step. */
  spent: boolean;
  /** Down from the last scene: on to the next section. */
  leave: boolean;
  /** The size of its wheel events: the last, the largest, the smallest since the largest, and how many fell in a row. */
  size: number;
  peak: number;
  low: number;
  falls: number;
  time: number;
};

/* The playhead, in seconds: finish a scene that was left early, and go back to the one before. */
const FINISH = 0.35;
const BACK = 0.6;
/* Lenis covers 1 - e^(-6t) of the way to where the scroll will stop, so speed / 6 is what is still to come. */
const GLIDE = 6;

/* All must hold, in the CSS as well: without them, or in a window too low to hold a scene, the page is a normal, readable document. */
const LIVE = `${MOTION_OK} and (scripting: enabled) and (min-height: 500px)`;

/* Where things are in room-night.webp, as fractions of the picture. */
const PHOTO = 2400 / 1371;
const LAPTOP = { x: 0.4729, y: 0.521, w: 0.0579, h: 0.0634 }; // to just inside the dark frame
const CLOSE = { x: 0.4, y: 0.45, w: 0.203, h: 0.205, width: 1092, height: 630 };

const clamp = gsap.utils.clamp(0, 1);
const between = (v: number, from: number, to: number) => clamp((v - from) / (to - from));

/* A steady camera: constant speed, with a short start and a softer stop. */
const START = 0.1;
const STOP = 0.24;
const TOP_SPEED = 1 / (1 - START / 2 - STOP / 2);
const steady = (t: number) => {
  if (t < START) return (TOP_SPEED * t * t) / (2 * START);
  if (t > 1 - STOP) return 1 - (TOP_SPEED * (1 - t) ** 2) / (2 * STOP);
  return TOP_SPEED * (t - START / 2);
};

export function Descent() {
  const section = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = section.current!;
      const part = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
      const stage = part("stage");
      const photo = part("photo");
      const close = part("close");
      const scrim = part("scrim");
      const pane = part("pane");
      const film = part("film");
      const copy = part("copy");
      const tall = part("tall");
      const how = part("how");
      const moving = [photo, close, scrim, pane, film];

      const setTone = (tone: "day" | "night" | "photo") => {
        if (root.dataset.tone !== tone) root.dataset.tone = tone;
      };

      const mm = gsap.matchMedia();
      mm.add({ live: LIVE, always: "(min-width: 1px)" }, ({ conditions }) => {
        if (!conditions?.live) {
          // The still page: only the bar changes. It takes an Ink ground as soon as the words can pass under
          // it, and a white one when the film does.
          const bar = () => setTone(film.getBoundingClientRect().top < 40 ? "day" : window.scrollY > 8 ? "night" : "photo");
          ScrollTrigger.create({ trigger: root, start: "top top", end: "bottom top", onUpdate: bar, onRefresh: bar });
          return () => setTone("photo");
        }

        const measure = () => {
          const W = stage.clientWidth;
          const H = stage.clientHeight;
          const bw = photo.offsetWidth;
          const bh = photo.offsetHeight;
          // The picture as object-fit: cover draws it, before the crop.
          const iw = Math.max(bw, bh * PHOTO);
          const ih = iw / PHOTO;
          const ix = (bw - iw) / 2;
          const iy = (bh - ih) / 2;
          const w = LAPTOP.w * iw;
          const h = LAPTOP.h * ih;
          // On a phone the stage is the small viewport. The room must also fill the strip that opens
          // below it when the address bar goes away.
          const below = Math.max(H, tall.offsetHeight) - H / 2;
          const zoom = Math.max(W / w, (2 * below) / h) * 1.001;
          const cx = ix + LAPTOP.x * iw + w / 2;
          const cy = iy + LAPTOP.y * ih + h / 2;
          const at = (s: number) => {
            const c = (1 - 1 / s) / (1 - 1 / zoom);
            return { x: cx + (W / 2 - cx) * c, y: cy + (H / 2 - cy) * c };
          };
          // The scrim can go once the picture's lower edge is off the screen (at once, unless it is a phone).
          let clear = 1;
          while (clear < zoom && at(clear).y + (bh - cy) * clear < H / 2 + below - 1) clear += 0.05;
          return { W, H, iw, ih, ix, iy, w, h, cx, cy, zoom, at, clear, fit: Math.max(w / W, h / H) };
        };

        let g = measure();
        const camera = { t: 0 };

        const draw = () => {
          const k = steady(camera.t);
          const inside = camera.t >= 1;
          const still = camera.t <= 0;
          moving.forEach((el) => (el.style.willChange = still || inside ? "auto" : "transform"));

          const s = Math.exp(Math.log(g.zoom) * k);
          const { x, y } = g.at(s);
          const move = still ? "none" : `translate(${x - g.cx * s}px, ${y - g.cy * s}px) scale(${s})`;
          const seen = inside ? "hidden" : "visible";
          photo.style.transform = move;
          photo.style.visibility = seen;
          scrim.style.transform = move;
          scrim.style.visibility = seen;
          scrim.style.opacity = String(1 - between(s, g.clear, g.clear * 1.7));
          close.style.transform =
            `translate(${x + (g.ix + CLOSE.x * g.iw - g.cx) * s}px, ${y + (g.iy + CLOSE.y * g.ih - g.cy) * s}px) ` +
            `scale(${(CLOSE.w * g.iw * s) / CLOSE.width}, ${(CLOSE.h * g.ih * s) / CLOSE.height})`;
          close.style.visibility = seen;
          close.style.opacity = String(between(s, 1.35, 2.1));

          // The pane is the laptop's screen: a clipping box moved by transforms only. The film inside
          // it undoes the pane's stretch, always covers it, and is exactly 1:1 before the pane is full.
          pane.style.visibility = still ? "hidden" : "visible";
          pane.style.opacity = String(between(s, 1.03, 1.45));
          if (inside) {
            pane.style.transform = film.style.transform = "none";
          } else {
            const sx = (g.w * s) / g.W;
            const sy = (g.h * s) / g.H;
            const full = Math.min(1, -Math.log(g.fit) / Math.log(g.zoom));
            const f = Math.exp(Math.log(g.fit) * (1 - Math.min(1, k / full)) ** (1 + 0.3 * (1 - full)));
            const left = (g.w * s) / 2;
            const top = (g.h * s) / 2;
            // The film and the laptop's screen have different shapes. On a wide window keep the film's left
            // edge, where the words are; on a phone show the part with the words, a little below the middle.
            const side = Math.max(0, g.W * f - g.w * s) / 2;
            const lower = 0.09 * Math.max(0, g.H * f - g.h * s);
            pane.style.transform = `translate(${x - left}px, ${y - top}px) scale(${sx}, ${sy})`;
            film.style.transform =
              `translate(${(left - (g.W * f) / 2 + side) / sx}px, ${(top - (g.H * f) / 2 - lower) / sy}px) scale(${f / sx}, ${f / sy})`;
          }

          // The bar takes its white ground when the edge of the laptop's screen passes under it.
          setTone(inside || y - (g.h * s) / 2 < 40 ? "day" : "photo");
        };

        // Let the film measure itself at its real size while ScrollTrigger refreshes.
        const flatten = () => {
          pane.style.transform = film.style.transform = "none";
        };
        ScrollTrigger.addEventListener("refreshInit", flatten);

        const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
        tl.to(camera, { t: 1, duration: DIVE, onUpdate: draw }, 0);
        tl.to(copy, { autoAlpha: 0, y: () => -0.09 * stage.clientHeight, duration: DIVE * 0.2 }, 0.05);
        draw();
        ScrollTrigger.create({
          trigger: root,
          animation: tl,
          start: "top top",
          end: () => `+=${DIVE * UNIT * stage.offsetHeight}`,
          scrub: true,
          invalidateOnRefresh: true,
          onRefresh: () => {
            g = measure();
            draw();
          },
        });

        /* The film. `scene` is where the visitor is: 0 is the first frame, on the laptop; 1 to 4 are the scenes. */
        const reel = filmTimeline(film.querySelector<HTMLElement>("[data-film]")!, gsap.timeline({ paused: true }));
        const rests = [0, ...FILM_SCENES.map((s) => s.rest)];
        let scene = -1;
        let player: gsap.core.Timeline | null = null;
        let onScreen = true;

        const show = (next: number, cut: boolean) => {
          if (next === scene) return;
          const from = scene;
          scene = next;
          player?.kill();
          player = null;
          if (cut || from < 0) {
            reel.time(rests[next]);
            return;
          }
          player = gsap.timeline({ paused: document.hidden || !onScreen });
          if (next < from) {
            player.to(reel, { time: rests[next], duration: BACK, ease: "power2.inOut" });
            return;
          }
          // Forward: end what is still playing, then play the new scene at its own speed.
          if (reel.time() < rests[next - 1] - 0.01) player.to(reel, { time: rests[next - 1], duration: FINISH, ease: "power1.inOut" });
          player.to(reel, { time: rests[next], duration: FILM_SCENES[next - 1].seconds, ease: "none" });
        };

        /* Places in the scroll, in pixels inside the section. `rests[n]` below is time; `rest(n)` here is scroll. */
        const map = () => {
          const H = stage.offsetHeight;
          const dive = DIVE * UNIT * H;
          const rim = how.offsetTop - dive;
          const end = root.offsetHeight;
          const zone = (end - H - dive - 2 * rim) / (SCENES - 1);
          return { H, dive, zone, first: dive + rim, release: end - H, end };
        };
        let at = map();
        let top = 0; // the section's own place in the page
        const rest = (n: number) => (n < 1 ? at.dive : at.first + (n - 1) * at.zone);
        const here = () => window.scrollY - top;

        let gesture: Gesture | null = null;
        let finger = false;
        let held = false; // the finger is ours, not the browser's
        let startY = 0;
        let glide: gsap.core.Tween | null = null;
        let byHand = false; // the last thing that moved the page was a gesture

        const stopGlide = () => {
          glide?.kill();
          glide = null;
        };
        /* Moves the target that Lenis follows, so it starts and stops softly, and any new wheel or finger wins. */
        const glideTo = (y: number) => {
          stopGlide();
          const from = here();
          if (Math.abs(y - from) < 2) return;
          const duration = gsap.utils.clamp(0.45, 0.85, Math.abs(y - from) / 1400);
          const to = { y: from };
          glide = gsap.to(to, {
            y,
            duration,
            ease: "sine.inOut",
            onUpdate: () => scrollToTarget(top + to.y),
            onComplete: () => {
              glide = null;
            },
          });
        };

        /* The page scrolls itself: to the first scene (1) or to the top (0). Only a gesture the other way turns it round. */
        let flight: { to: 0 | 1; end: number } | null = null;
        const flying = () => {
          if (flight && performance.now() > flight.end) flight = null; // something else took the scroll
          return flight;
        };
        const fly = (to: 0 | 1) => {
          if (flying()?.to === to) return;
          const y = here();
          const goal = to ? rest(1) : 0;
          if (Math.abs(goal - y) < 2) return;
          stopGlide();
          byHand = true;
          if (!to) show(0, false);
          const seconds = Math.max(0.6, (to ? FLY_IN : FLY_OUT) * Math.min(1, Math.abs(goal - y) / rest(1)));
          const mine = { to, end: performance.now() + seconds * 1000 + 400 };
          flight = mine;
          scrollToTarget(top + goal, {
            seconds,
            ease: flyEase,
            onDone: () => {
              if (flight !== mine) return;
              flight = null;
              if (to) show(1, false);
              // What is left of the gesture (a trackpad runs on for a while) has had its step.
              if (gesture) Object.assign(gesture, { where: to ? "in" : "above", origin: to, anchor: here(), sum: 0, spent: true });
            },
          });
        };
        const land = () => {
          if (!flight) return;
          flight = null;
          haltScroll();
        };

        const begin = (kind: Gesture["kind"], dir: number) => {
          const y = here();
          stopGlide();
          byHand = true;
          gesture = {
            kind,
            where: y < at.dive - 1 ? "above" : y > at.release + 2 ? "below" : "in",
            origin: Math.max(0, scene),
            anchor: y,
            sum: 0,
            dir,
            spent: false,
            leave: false,
            size: 0,
            peak: 0,
            low: Infinity,
            falls: 0,
            time: performance.now(),
          };
        };

        /* What the gesture means so far. */
        const follow = () => {
          const g = gesture;
          if (!g) return;
          const y = here();
          const meant = Math.abs(g.sum) >= NUDGE[g.kind];
          if (flying()) {
            if (meant) fly(g.dir > 0 ? 1 : 0);
            return;
          }
          if (y < at.dive - 1) {
            g.where = "above";
            if (meant && (!finger || held)) fly(g.dir > 0 ? 1 : 0);
            else show(0, false);
            return;
          }
          if (g.where !== "in") {
            if (g.where === "below" && y > at.release) {
              g.leave = g.dir > 0;
              return;
            }
            // It has just come into the film, at the first or the last scene. It stops there.
            g.origin = g.where === "above" ? 1 : SCENES;
            g.where = "in";
            g.anchor = y;
            g.sum = 0;
            g.spent = true;
          }
          const moved = y - g.anchor;
          const d = g.kind === "wheel" || Math.abs(g.sum) > Math.abs(moved) ? g.sum : moved;
          const far = Math.abs(d) / at.zone;
          const extra = far < LONG[g.kind] ? 0 : Math.floor(far - LONG[g.kind]) + 1;
          const steps = Math.abs(d) < NUDGE[g.kind] ? 0 : (g.spent ? 0 : 1) + extra;
          const wanted = g.origin + Math.sign(d) * steps;
          g.leave = wanted > SCENES && g.origin === SCENES;
          // A long one ends at the first or the last scene. Only a gesture that starts there goes out.
          const next = gsap.utils.clamp(g.origin > 1 ? 1 : 0, SCENES, wanted);
          if (next === 0 && steps > 0 && (!finger || held)) return fly(0);
          show(next, false);
          // Not past the scene's own place: what is left of the glide would run out of the film.
          if (next > 0 && !g.leave && !finger && (g.spent || steps > 0) && g.dir * (y - rest(next)) > 1) scrollToTarget(top + rest(next));
        };

        const quiet = gsap
          .delayedCall(QUIET, () => {
            const g = gesture;
            if (!g || finger) return;
            if (g.kind !== "wheel") gesture = null;
            const y = here();
            if (flying() || y >= at.end - 1) return;
            // Let go on the way: it goes on by itself.
            if (y < at.dive - 1) return void (y > 2 && g.dir && fly(g.dir > 0 ? 1 : 0));
            if (g.leave) glideTo(at.end);
            else if (g.where === "below") return;
            else if (scene > 0) glideTo(rest(scene));
            else if (y > at.first) glideTo(at.dive);
          })
          .pause();

        const onWheel = (e: WheelEvent) => {
          if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
          const delta = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? at.H : 1);
          const size = Math.abs(delta);
          const now = performance.now();
          const g = gesture;
          const gap = g ? now - g.time : Infinity;
          // A trackpad goes on by itself after the fingers have left. A new flick on top of that is louder again.
          const again = g && ((g.falls >= 8 && g.low < g.peak / 2 && size > Math.max(12, g.low * 1.8)) || (gap > 80 && g.size < g.peak * 0.6 && size > Math.max(12, g.size * 1.5)));
          if (!g || g.kind !== "wheel" || gap > PAUSE || (Math.sign(delta) !== g.dir && size > 2) || again) begin("wheel", Math.sign(delta));
          else stopGlide();
          const live = gesture!;
          // Eight in a row, to under half: the fingers have left, and it stays so for this gesture.
          if (live.falls < 8 || live.low > live.peak / 2) live.falls = size <= live.size * 1.05 ? live.falls + 1 : 0;
          live.time = now;
          live.size = size;
          if (size >= live.peak) {
            live.peak = size;
            live.low = Infinity;
          } else live.low = Math.min(live.low, size);
          live.sum += delta;
          follow();
          quiet.restart(true);
        };
        /*
          On the way in, and back out of the first scene, the finger only says which way: the browser must not
          scroll as well. It has to be told at the first move. Down at the very top stays the browser's (reload).
        */
        let startX = 0;
        const hold = (e: TouchEvent) => {
          if (e.touches.length > 1 || !e.cancelable) return;
          if (!held) {
            const dy = startY - e.touches[0].clientY;
            const y = here();
            if (!dy || Math.abs(startX - e.touches[0].clientX) > Math.abs(dy)) return;
            held = !!flying() || (dy > 0 ? y < at.dive - 1 : y > 2 && y < at.first + 3 && scene < 2);
          }
          if (held) e.preventDefault();
        };
        const onTouchStart = (e: TouchEvent) => {
          finger = true;
          held = false;
          startX = e.touches[0].clientX;
          if (glide) scrollToTarget(window.scrollY + 0.5); // hold still under the finger
          begin("touch", 0);
          startY = e.touches[0].clientY;
          if (e.touches.length > 1) gesture = null; // a pinch
        };
        const onTouchMove = (e: TouchEvent) => {
          if (gesture?.kind !== "touch") return;
          gesture.sum = startY - e.touches[0].clientY;
          gesture.dir = Math.sign(gesture.sum);
          follow();
        };
        const onTouchEnd = (e: TouchEvent) => {
          finger = e.touches.length > 0;
          quiet.restart(true);
        };
        const onKey = (e: KeyboardEvent) => {
          const dir = SCROLL_KEYS.get(e.key);
          if (!dir || e.metaKey || e.ctrlKey || e.altKey) {
            stopGlide();
            if (e.key === "Home" || e.key === "End") land();
            gesture = null;
            return;
          }
          const way = e.key === " " && e.shiftKey ? -1 : dir;
          const y = here();
          const onControl = (e.target as Element).closest?.("input, textarea, select") || (e.key === " " && (e.target as Element).closest?.("button, a"));
          if (!onControl && (flying() || (way > 0 ? y < at.dive - 1 : y > 2 && y < at.first + 3 && scene < 2))) {
            e.preventDefault();
            gesture = null;
            return fly(way > 0 ? 1 : 0);
          }
          if (!e.repeat || gesture?.kind !== "key") begin("key", way);
          quiet.restart(true);
        };
        // A link, a button or the scrollbar: from here on the scroll is not a gesture.
        const onPointer = (e: PointerEvent) => {
          if (e.pointerType === "touch") return;
          if (flying() && stage.contains(e.target as Node)) return; // a click on the picture is not a wish to stop
          land();
          stopGlide();
          byHand = false;
          gesture = null;
        };
        const listeners = new AbortController();
        const on = { passive: true, signal: listeners.signal };
        window.addEventListener("wheel", onWheel, on);
        stage.addEventListener("touchmove", hold, { passive: false, signal: listeners.signal });
        window.addEventListener("touchstart", onTouchStart, on);
        window.addEventListener("touchmove", onTouchMove, on);
        window.addEventListener("touchend", onTouchEnd, on);
        window.addEventListener("touchcancel", onTouchEnd, on);
        window.addEventListener("keydown", onKey, { signal: listeners.signal });
        window.addEventListener("pointerdown", onPointer, on);

        /*
          Scrolling that is not a gesture (a link, the scrollbar, a reload): the nearest scene. `left` is how
          much is still to come, 0 when the scroll has stopped.
        */
        const place = (y: number, left: number, cut = false) => {
          if (y < at.dive - 1) return show(0, cut);
          if (left < 0 && y + left < at.dive - at.zone / 2 && y < at.first + at.zone / 2) return show(0, false);
          if (scene === 0 && left <= 0 && !cut) return; // on the first frame, after going up
          const next = gsap.utils.clamp(1, SCENES, Math.round((y + left - at.first) / at.zone) + 1);
          if (!cut && ((left < 0 && next > scene) || (left > 0 && next < scene))) return;
          show(next, cut);
        };

        let lastY = 0;
        let lastTime = 0;
        const settle = gsap
          .delayedCall(QUIET, () => {
            if (gesture || glide || flying()) return;
            place(lastY, 0);
            // The end of a glide from the dive, or from below, ran into the film.
            if (byHand && scene > 0 && lastY >= at.dive - 1 && lastY <= at.release) glideTo(rest(scene));
          })
          .pause();
        ScrollTrigger.create({
          trigger: root,
          start: "top top",
          end: "bottom top",
          onUpdate: (self) => {
            const y = self.scroll() - self.start;
            const now = performance.now();
            const step = y - lastY;
            const time = (now - lastTime) / 1000;
            lastY = y;
            lastTime = now;
            const way = flying();
            if (way) {
              // The film starts as soon as the screen is the visitor's own.
              if (way.to && y >= at.dive - 1) show(1, false);
              return;
            }
            // More than a screen in one frame is a jump (a reload, a script), not a scroll.
            if (Math.abs(step) > at.H) {
              stopGlide();
              gesture = null;
              return place(y, 0, true);
            }
            if (gesture?.kind === "wheel" && now - gesture.time > PAUSE) gesture = null;
            if (gesture) {
              follow();
              if (gesture.kind !== "wheel") quiet.restart(true); // the page is still moving
            } else if (!glide) {
              // The first step after a rest says which way, not how fast.
              place(y, time > 0.12 ? Math.sign(step) : gsap.utils.clamp(-at.H, at.H, step / Math.max(0.008, time) / GLIDE));
              settle.restart(true);
            }
          },
          onRefresh: (self) => {
            const old = at;
            const kept = scene > 0 && lastY >= old.dive && lastY <= old.release;
            at = map();
            top = self.start;
            lastY = Math.max(0, self.scroll() - self.start);
            if (flight) {
              if (old.H === at.H) return;
              const { to } = flight;
              flight = null;
              fly(to);
            } else if (kept && old.H !== at.H) {
              // The window has a new size: stay with the scene, at its new place.
              const n = scene;
              stopGlide();
              gesture = null;
              requestAnimationFrame(() => n === scene && window.scrollTo(0, top + rest(n)));
            } else if (!gesture && !glide) place(lastY, 0, true);
          },
        });

        // Real time only passes while somebody can see it.
        const wake = () => {
          const run = onScreen && !document.hidden;
          if (run) gsap.ticker.tick(); // catch the clock up first, or the scene would leap by the time away
          player?.paused(!run);
        };
        document.addEventListener("visibilitychange", wake);
        ScrollTrigger.create({
          trigger: root,
          start: "top bottom",
          end: "bottom top",
          onToggle: ({ isActive }) => {
            onScreen = isActive;
            wake();
          },
        });

        return () => {
          document.removeEventListener("visibilitychange", wake);
          listeners.abort();
          land();
          stopGlide();
          quiet.kill();
          settle.kill();
          player?.kill();
          ScrollTrigger.removeEventListener("refreshInit", flatten);
          moving.forEach((el) => el.removeAttribute("style"));
          setTone("photo");
        };
      });
      return () => mm.revert();
    },
    { scope: section },
  );

  return (
    <section
      ref={section}
      className={styles.descent}
      data-at="1300"
      data-tone="photo"
      style={{ "--dive": DIVE, "--scenes": SCENES } as CSSProperties}
    >
      <span id="how" className={styles.anchor} data-part="how" />
      <span className={styles.tall} data-part="tall" aria-hidden="true" />
      <div className={styles.stage} data-part="stage">
        <div className={styles.hero}>
          <div className={styles.photo} data-part="photo">
            <Image
              src="/landing/room-night.webp"
              alt="An empty boardroom at night, one laptop open on the long table, the city lit behind the glass"
              fill
              preload
              sizes="(max-width: 820px) max(100vw, 105vh), max(100vw, 175vh)"
              className={styles.cover}
            />
            <RoomLights ratio={PHOTO} screen={LAPTOP} />
          </div>
          <div className={styles.close} data-part="close" aria-hidden="true">
            <Image src="/landing/room-night-close.webp" alt="" fill loading="eager" fetchPriority="low" sizes="1092px" />
          </div>
          <div className={styles.scrim} data-part="scrim" />
          <div className={`${styles.copy} ${theme.pad}`} data-part="copy">
            <h1 className={theme.h1}>
              <span>Rehearse the room</span> <span>before you walk into it.</span>
            </h1>
            <div className={styles.aside}>
              <p className={theme.lead}>
                GRWU is a live AI audience. Say the whole thing out loud tonight, take the hard questions, and get your
                score and three fixes before the meeting.
              </p>
              <AuthLink href="/sign-up" signedInHref="/rehearsals/new" className={`${theme.btnWhite} ${styles.act}`}>
                Start a dry run
              </AuthLink>
            </div>
          </div>
        </div>
        <div className={styles.pane} data-part="pane">
          <div className={styles.film} data-part="film">
            <Film />
          </div>
        </div>
      </div>
    </section>
  );
}
