import { gsap } from "@/components/motion/gsap";
import { areaX, BARS, LINES, profile, rim, ringPath, SEATS, STEPS, tracePath, YOU } from "./FilmData";
import { SLIDES } from "./FilmSlides";

/*
  The film is one function of time: paint(t) puts every element where it belongs at t, and one linear
  tween moves t. So it plays the same forwards, backwards and after a jump, and a resize only has to
  measure again and paint the same t. The parent runs the playhead from one scene's rest to the next in
  real time, and back again faster.

  The times below are the script. Each is where one scene is finished, and starts to become the next.
*/
const TO_ROOM = 4.7;
const TO_SCORE = 15.2;
const TO_RUNS = 18.6;
const END = 21.6;
const SCRIPT = [0, TO_ROOM, TO_SCORE, TO_RUNS, END];
/* How long each scene takes to play, in seconds. The room plays as written, the others a little slower. */
const SECONDS = [5.6, 10.5, 4, 3.6];

/** Each scene's finished state, and how long it takes to play from the scene before, in seconds. */
export const FILM_SCENES = SECONDS.map((seconds, i) => ({ rest: Number(SECONDS.slice(0, i + 1).reduce((a, b) => a + b, 0).toFixed(2)), seconds }));
export const FILM_LENGTH = FILM_SCENES[FILM_SCENES.length - 1].rest;
const ROOM_REST = FILM_SCENES[1].rest;

/** From the parent's seconds to the script. */
const scripted = (time: number) => {
  const found = FILM_SCENES.findIndex(({ rest }) => time <= rest);
  const i = found < 0 ? FILM_SCENES.length - 1 : found;
  const { rest, seconds } = FILM_SCENES[i];
  return SCRIPT[i + 1] - ((rest - time) / seconds) * (SCRIPT[i + 1] - SCRIPT[i]);
};

/* Only here do the scenes lie on top of each other. The same condition is in Film.module.css. */
const LIVE = "(prefers-reduced-motion: no-preference) and (scripting: enabled) and (min-height: 500px)";

const io = gsap.parseEase("power2.inOut");
const out = gsap.parseEase("power3.out");
const gentle = gsap.parseEase("sine.out");
const inn = gsap.parseEase("power2.in");
const soft = gsap.parseEase("sine.inOut");
const back = gsap.parseEase("back.out(1.7)");
const clamp = gsap.utils.clamp(0, 1);
const seg = (t: number, from: number, length: number) => clamp((t - from) / length);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

type El = HTMLElement | SVGElement;
type Box = { x: number; y: number; w: number; h: number };

/* Writes a style or an attribute only when it is a new value, and remembers what it wrote to. */
const last = new Map<Element, Record<string, string>>();
const before = new Map<Element, Record<string, string | null>>();
function changed(el: Element, key: string, value: string) {
  let seen = last.get(el);
  if (!seen) last.set(el, (seen = {}));
  if (seen[key] === value) return false;
  seen[key] = value;
  return true;
}
const fade = (el: El, o: number) => {
  const v = o <= 0 ? "0" : o >= 1 ? "1" : o.toFixed(3);
  if (changed(el, "o", v)) el.style.opacity = v;
};
const move = (el: El, x = 0, y = 0, scale = 1, rotate = 0) => {
  const v = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)${rotate ? ` rotate(${rotate.toFixed(2)}deg)` : ""}${scale === 1 ? "" : ` scale(${scale.toFixed(4)})`}`;
  if (changed(el, "t", v)) el.style.transform = v;
};
const css = (el: El, value: string) => {
  if (changed(el, "t", value)) el.style.transform = value;
};
const attr = (el: Element, name: string, value: string) => {
  const old = before.get(el) ?? {};
  if (!(name in old)) before.set(el, { ...old, [name]: el.getAttribute(name) });
  if (changed(el, name, value)) el.setAttribute(name, value);
};
/* Back to the markup as the server wrote it. */
function restore(root: HTMLElement) {
  for (const el of [...last.keys()].filter((e) => root.contains(e))) {
    const { style } = el as El;
    style.opacity = style.transform = style.strokeDasharray = "";
    Object.entries(before.get(el) ?? {}).forEach(([name, value]) => (value === null ? el.removeAttribute(name) : el.setAttribute(name, value)));
    last.delete(el);
    before.delete(el);
  }
  root.removeAttribute("data-live");
}

/* When each voice speaks: unhurried, with a pause before you answer. You are cut off, and the last voice stays up. */
const SPEECH = [
  { from: TO_ROOM + 1.7, length: 2.6 },
  { from: TO_ROOM + 5.2, length: 2.5 },
  { from: TO_ROOM + 7.6, length: 1.9 },
];
/* Along the table's edge: from, to, start, length. The CFO reaches you past the Investor, you reach both sides. */
const PULSES = [
  [0.125, -0.375, [TO_ROOM + 1.9, TO_ROOM + 3.2], 1.15],
  [0.625, 0.125, [TO_ROOM + 5.4], 1.5],
  [0.625, 1.125, [TO_ROOM + 5.4], 1.5],
  [0.375, 0.625, [TO_ROOM + 7.8, TO_ROOM + 8.7], 0.8],
] as const;

const levelAt = (clip: number[], i: number) => {
  if (i <= 0 || i >= clip.length - 1) return 0;
  const a = Math.floor(i);
  return mix(clip[a], clip[a + 1], i - a);
};

export function filmTimeline(root: HTMLElement, tl: gsap.core.Timeline): gsap.core.Timeline {
  const all = <T extends El = HTMLElement>(name: string, within: ParentNode = root) => [...within.querySelectorAll<T>(`[data-f="${name}"]`)];
  const one = <T extends El = HTMLElement>(name: string, within: ParentNode = root) => within.querySelector<T>(`[data-f="${name}"]`)!;

  const marks = all("mark");
  const markRow = one("marks");
  const words = all("words").map((el) => ({ title: all("hword", el), lead: one("lead", el) }));
  const stages = all("stage");

  const rows = all("row").map((el) => {
    const value = one("value", el);
    return { el, value, label: el.firstElementChild as HTMLElement, chars: all("char", el), caret: el.querySelector<HTMLElement>('[data-f="caret"]'), under: el.querySelector<HTMLElement>('[data-f="under"]') };
  });
  const chips = all("chip");
  const empties = all("empty");
  const deck = one("deck");
  const slides = all("slide").map((el) => ({ el, wipe: one("wipe", el), unwipe: one("unwipe", el) }));
  const count = one("count");
  const counted = one("counted");

  const room = one("room");
  const table = one("table");
  const edge = one<SVGElement>("edge");
  const pulses = all<SVGElement>("pulse").map((el) => ({ el, dashes: [...el.children] as SVGElement[] }));
  const seats = all("seat").map((el) => {
    const [still, live] = el.querySelectorAll<SVGElement>('[data-f="ring"] path');
    return { el, name: one("name", el), face: one("face", el), touch: one<HTMLButtonElement>("touch", el), ring: one<SVGElement>("ring", el), still, live };
  });
  const says = all("says");
  const captions = one("captions");
  const lines = all("line").map((el) => ({ el, who: one("who", el), words: all("word", el) }));

  const scores = all("score").map((el) => all("strip", el));
  const scoreRows = all("score");
  const notes = all("note");
  const plot = one("plot");
  const trace = one<SVGElement>("trace");
  const tracePathEl = trace.firstElementChild as SVGElement;
  const head = one("head");
  const posts = all("post");
  const areas = all("area").map((el) => ({ dot: one("dot", el), value: one("value", el) }));
  const fixes = all("fix");
  const axis = one("axis");
  const names = one("names");
  const axisLabel = one("axislabel");
  const runsBox = one("runs");
  const runs = all("run").map((el) => ({ el, mini: one("mini", el), svg: one<SVGElement>("minitrace", el), dots: all("minidot", el) }));

  /* Everything that has to be read from the page, once for each size. Offsets ignore the camera's transform. */
  const measure = () => {
    const box = (el: HTMLElement): Box => {
      let x = 0;
      let y = 0;
      for (let n: HTMLElement | null = el; n && !stages.includes(n); n = n.offsetParent as HTMLElement | null) {
        x += n.offsetLeft;
        y += n.offsetTop;
      }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    };
    const W = stages[0].offsetWidth;
    const H = stages[0].offsetHeight;
    const phone = root.offsetWidth <= 820;

    // The brief folds up to make room for the deck: labels keep their size, what was typed gets smaller.
    const inner = box(deck.parentElement!);
    const deckBox = box(deck);
    const rowBoxes = rows.map(({ el, value, label, chars, caret }) => ({
      row: box(el),
      value: { x: value.offsetLeft, y: value.offsetTop, w: value.offsetWidth, h: value.offsetHeight },
      label: label.offsetHeight,
      // Before the first character, then after each one.
      carets: chars.length ? [{ x: chars[0].offsetLeft, y: chars[0].offsetTop, h: chars[0].offsetHeight }, ...chars.map((c) => ({ x: c.offsetLeft + c.offsetWidth, y: c.offsetTop, h: c.offsetHeight }))] : [],
      caretH: caret?.offsetHeight ?? 0,
    }));
    const room4 = deckBox.y - inner.y - Math.min(56, H * 0.05);
    const fixed = rowBoxes.reduce((s, r) => s + r.value.y, 0);
    const tall = rowBoxes.reduce((s, r) => s + r.value.h, 0);
    const least = Math.min(26, H * 0.022);
    const fold = gsap.utils.clamp(0.36, phone ? 0.9 : 0.74, (room4 - fixed - least * 2) / tall);
    const gap = gsap.utils.clamp(4, 52, (room4 - fixed - tall * fold) / 2);
    let at = inner.y;
    const folded = rowBoxes.map((r) => {
      const y = at - r.row.y;
      at += r.value.y + r.value.h * fold + gap;
      return y;
    });
    // A single block with air under it would hang from the top: share what is left.
    const spare = Math.max(0, (inner.y + room4 - (at - gap)) / 2);

    const roomBox = box(room);
    const spot = (u: number) => {
      const p = rim(u);
      return { x: roomBox.x + p.x * roomBox.w, y: roomBox.y + p.y * roomBox.h };
    };
    const seatAt = SEATS.map(({ u }) => spot(u));
    const nameY = seats[0].name.offsetTop; // the label, under the middle of the ring
    const nameSize = parseFloat(getComputedStyle(seats[0].name).fontSize);
    const chipSize = parseFloat(getComputedStyle(chips[0]).fontSize);
    const chipBoxes = chips.map(box);

    const pulsePaths = PULSES.map(([from, to]) => {
      let d = "";
      for (let i = 0; i <= 48; i++) {
        const p = spot(mix(from, to, i / 48));
        d += `${i ? "L" : "M"}${(p.x - roomBox.x).toFixed(1)} ${(p.y - roomBox.y).toFixed(1)}`;
      }
      return d;
    });
    const captionBoxes = lines.map(({ el }) => ({ top: el.offsetTop, bottom: el.offsetTop + el.offsetHeight }));

    const [tensAt, onesAt] = [...scoreRows[0].children] as HTMLElement[];
    const figure = onesAt.offsetLeft - tensAt.offsetLeft;

    const plotBox = box(plot);
    const axisBox = box(axis);
    const runsAt = box(runsBox);
    const minis = runs.map(({ mini }) => box(mini));
    // How far along the drawn line each step of time is, so the line can be drawn at a steady pace in time.
    const lengths = [0];
    for (let i = 1; i <= STEPS; i++) {
      const dy = (profile(0, i / STEPS) - profile(0, (i - 1) / STEPS)) * plotBox.h;
      lengths.push(lengths[i - 1] + Math.hypot(plotBox.w / STEPS, dy));
    }

    const leads = words.map(({ lead }) => lead.offsetTop);

    return { W, H, phone, leads, rowBoxes, fold, folded: folded.map((y) => y + spare), slides: slides.map(({ el }) => box(el)), roomBox, seatAt, shrink: nameSize / chipSize, nameY, chipBoxes, pulsePaths, captionBoxes, captionsH: captions.offsetHeight, figure, plotBox, axisBox, runsAt, minis, lengths };
  };

  let g!: ReturnType<typeof measure>;
  const fit = () => {
    g = measure();
    attr(trace, "viewBox", `0 0 ${g.plotBox.w} ${g.plotBox.h}`);
    runs.forEach(({ svg }, i) => {
      attr(svg, "viewBox", `0 0 ${g.minis[i].w} ${g.minis[i].h}`);
      attr(svg.firstElementChild!, "d", tracePath(i, g.minis[i].w, g.minis[i].h));
    });
    pulses.forEach(({ dashes }, i) => dashes.forEach((p) => attr(p, "d", g.pulsePaths[i])));
  };

  const dash = (el: SVGElement, value: string) => {
    if (changed(el, "dash", value)) el.style.strokeDasharray = value;
  };

  /* The words on the left, and the marks beside them. */
  const starts = [-9, TO_ROOM, TO_SCORE, TO_RUNS, 99];
  const paintWords = (t: number) => {
    const lift = g.phone ? 16 : 44; // on a phone the marks are close under the headline
    words.forEach(({ title, lead }, i) => {
      const enter = starts[i] + 0.32; // once the old words have gone
      const leave = starts[i + 1];
      title.forEach((w, k) => {
        const a = out(seg(t, enter + k * 0.035, 0.5));
        const z = inn(seg(t, leave + k * 0.012, 0.22));
        fade(w, a * (1 - z));
        move(w, 0, (1 - a) * lift - z * lift * 0.7);
      });
      const a = out(seg(t, enter + 0.12, 0.5));
      const z = inn(seg(t, leave + 0.02, 0.24));
      fade(lead, a * (1 - z));
      move(lead, 0, (1 - a) * lift * 0.6 - z * lift * 0.4);
    });
    // The marks stay just above the paragraph, which starts higher or lower from scene to scene.
    const top = g.leads.reduce((y, next, i) => (i ? mix(y, next, io(seg(t, starts[i] + 0.08, 0.45))) : next), 0);
    move(markRow, 0, top - g.leads[0]);
    const ends = SCRIPT;
    marks.forEach((m, i) => css(m, `scaleX(${seg(t, ends[i], ends[i + 1] - ends[i]).toFixed(3)})`));
  };

  /* When each chip has become the label of its chair. */
  const LAND = [TO_ROOM + 0.95, TO_ROOM + 1.05, TO_ROOM + 1.15, TO_ROOM + 1];

  /* 1. The brief fills itself, the audience reads the deck. */
  let typed = [-1, -1, -1]; // unknown until the first paint, which sets every character
  const type = (row: number, k: number, on: number, folded: number) => {
    const { chars, caret, under, value } = rows[row];
    const box = g.rowBoxes[row];
    const n = Math.round(chars.length * k);
    if (typed[row] !== n) {
      const [a, b] = typed[row] < 0 ? [0, chars.length] : n > typed[row] ? [typed[row], n] : [n, typed[row]];
      for (let i = a; i < b; i++) fade(chars[i], i < n ? 1 : 0);
      typed[row] = n;
    }
    const at = box.carets[n];
    move(caret!, at.x, at.y + (at.h - box.caretH) / 2);
    fade(caret!, on);
    fade(under!, 1 - folded);
    move(value, 0, 0, mix(1, g.fold, folded));
  };
  const paintBrief = (t: number) => {
    const fold = io(seg(t, 2.75, 0.7));
    const gone = inn(seg(t, TO_ROOM, 0.35));
    rows.forEach(({ el, label }, i) => {
      move(el, 0, g.folded[i] * fold - (i === 1 ? 0 : gone * 24));
      fade(label, 1 - gone);
      if (i !== 1) fade(el, 1 - gone);
    });
    type(0, seg(t, 0.2, 0.95), 1 - seg(t, 1.25, 0.05), fold);
    type(2, seg(t, 1.45, 1.35), seg(t, 1.37, 0.05) * (1 - seg(t, 2.86, 0.05)), fold);
    move(rows[1].value, 0, 0, mix(1, g.fold, fold));

    // The people come in as chips, and leave as the voices around the table.
    chips.forEach((el, i) => {
      const inK = seg(t, 1.08 + i * 0.1, 0.32);
      const fly = seg(t, LAND[i] - 0.85, 0.85);
      const k = io(fly);
      const c = g.chipBoxes[i];
      const row = g.rowBoxes[1];
      const from = {
        x: row.row.x + row.value.x + (c.x + c.w / 2 - row.row.x - row.value.x) * g.fold,
        y: row.row.y + g.folded[1] + row.value.y + (c.y + c.h / 2 - row.row.y - row.value.y) * g.fold,
      };
      const to = { x: g.seatAt[i].x, y: g.seatAt[i].y + g.nameY };
      move(el, ((to.x - from.x) * k) / g.fold, ((to.y - from.y) * k) / g.fold - Math.sin(fly * Math.PI) * 26, mix(0.6 + 0.4 * back(inK), g.shrink / g.fold, k));
      fade(el, fly >= 1 ? 0 : seg(inK, 0, 0.5));
      fade(empties[i], 1 - seg(inK, 0.3, 0.5));
    });

    // The deck comes in, is read slide by slide, and gathers at your place.
    const you = g.seatAt[YOU];
    let read = 0;
    slides.forEach(({ el, wipe, unwipe }, i) => {
      const b = g.slides[i];
      const a = out(seg(t, 2.95 + i * 0.034, 0.6));
      const r = soft(seg(t, 3.52 + i * 0.064, 0.16));
      const z = io(seg(t, TO_ROOM + 0.04 + i * 0.022, 0.7));
      const far = 1 - a;
      move(
        el,
        far * (g.W * (0.35 + ((i * 7) % 5) * 0.09)) + (you.x - b.x - b.w / 2) * z,
        far * (g.H * (0.28 + ((i * 3) % 4) * 0.07)) + (you.y - b.y - b.h / 2) * z,
        mix(1 + far * 0.5, 0.12, z),
        far * (((i * 5) % 7) * 6 - 10) + z * (((i * 5) % 7) * 8 - 24),
      );
      fade(el, seg(a, 0, 0.35) * (1 - seg(z, 0.8, 0.2)));
      css(wipe, `translateX(${((r - 1) * 101).toFixed(2)}%)`);
      css(unwipe, `translateX(${((1 - r) * 101).toFixed(2)}%)`);
      if (r > 0.6) read++;
    });
    const n = String(read);
    if (changed(counted, "n", n)) counted.textContent = n;
    fade(count, seg(t, 3.75, 0.2) * (1 - gone));
  };

  /*
    2. The room. When the scene is finished you can point at a person, and the middle shows what they say.
    `lit` is how much each person is lit by that, `voice.z` how far their clip has come, `hint` a soft
    swell that goes round the table until somebody has been pointed at.
  */
  const HINT = [0, 3, 1, 2]; // CFO, Investor, you, Chair: round the table
  const lit = SEATS.map(() => 0);
  const voice = { z: 0 };
  const hint = { p: 0 };
  const paintRoom = (t: number) => {
    const open = out(seg(t, TO_ROOM + 0.2, 0.95));
    const leave = seg(t, TO_SCORE, 0.95);
    const unroll = io(seg(leave, 0.12, 0.88));
    fade(table, t >= TO_SCORE ? 1 - seg(leave, 0, 0.3) : seg(open, 0, 0.6));
    css(table, `scale(${(0.72 + 0.28 * open).toFixed(4)})`);

    // The table turns, its edge opens at the far side, and becomes the axis of the next drawing. Each
    // chair comes down where one of the four areas of the score will stand.
    fade(edge, leave > 0 && leave < 1 ? 1 : 0);
    const turn = io(seg(leave, 0, 0.5));
    const chair = (g.plotBox.w / g.axisBox.w / 3) * 4; // the edge is stretched a little, so chairs and areas meet
    const flat = (u: number) => ({ x: g.axisBox.x + clamp(0.5 + (u - 0.5) * chair) * g.axisBox.w, y: g.axisBox.y + 0.75 });
    const along = (u: number) => {
      const p = rim(u, turn);
      const f = flat(u);
      return { x: mix(g.roomBox.x + p.x * g.roomBox.w, f.x, unroll), y: mix(g.roomBox.y + p.y * g.roomBox.h, f.y, unroll) };
    };
    if (leave > 0 && leave < 1) {
      let d = "";
      for (let i = 0; i <= 72; i++) {
        const p = along(i / 72);
        d += `${i ? "L" : "M"}${(p.x - g.roomBox.x).toFixed(1)} ${(p.y - g.roomBox.y).toFixed(1)}`;
      }
      attr(edge, "d", d);
    }

    const any = Math.max(...lit);
    const hush = 1 - seg(leave, 0, 0.25);
    const active = [
      seg(t, SPEECH[0].from - 0.2, 0.25) * (1 - seg(t, SPEECH[0].from + SPEECH[0].length, 0.4)),
      seg(t, SPEECH[1].from - 0.2, 0.25) * (1 - seg(t, SPEECH[2].from, 0.12)),
      seg(t, SPEECH[2].from - 0.07, 0.12) * hush,
    ];
    let arrives = 0;
    pulses.forEach(({ el, dashes }, i) => {
      const [, , at, length] = PULSES[i];
      const k = at.map((s) => seg(t, s, length)).findLast((v) => v > 0) ?? 0;
      const live = k > 0 && k < 1;
      fade(el, live ? Math.min(1, (1 - k) * 5) * Math.min(1, k * 6) : 0);
      if (!live) return;
      if (i !== 1 && i !== 2) arrives = Math.max(arrives, Math.sin(seg(k, 0.72, 0.28) * Math.PI));
      const front = soft(k) * 1.02;
      [0.34, 0.2, 0.07].forEach((size, n) => {
        const from = Math.max(0, front - size);
        dash(dashes[n], `0 ${from.toFixed(4)} ${Math.max(0, front - from).toFixed(4)} 9`);
      });
    });

    seats.forEach(({ el, name, face, ring, still, live }, i) => {
      const { u, voice: clip, z } = SEATS[i];
      const born = seg(t, LAND[i] - 0.4, 0.55);
      const line = LINES.indexOf(i);
      const told = line < 0 ? 0 : active[line] * (1 - any);
      const on = Math.max(told, lit[i]);
      const swell = Math.sin(seg(hint.p, HINT[i] * 0.2, 0.4) * Math.PI) * (1 - any);
      const p = along(u);
      const home = g.seatAt[i];
      const grow = 1 + 0.07 * soft(on) + 0.03 * swell + (i === YOU ? arrives * 0.06 : 0);
      move(el, p.x - home.x, p.y - home.y, grow * (1 - inn(seg(leave, 0.1, 0.75)) * 0.96));
      fade(el, 1 - seg(leave, 0.8, 0.1));
      // The label takes over from the chip at the moment the chip lands on it.
      fade(name, (i === YOU ? seg(born, 0.5, 0.5) : t >= LAND[i] ? 1 : 0) * hush);
      css(ring, `scale(${(born ? 0.55 + 0.45 * back(born) : 0).toFixed(4)})`);
      fade(ring, seg(born, 0, 0.4));
      css(face, `scale(${(0.5 + 0.5 * out(born)).toFixed(4)})`);
      fade(face, seg(born, 0, 0.6) * (0.78 + 0.22 * Math.max(on, swell)) * (1 - seg(leave, 0.1, 0.4)));
      fade(live, Math.max(on, swell * 0.6));
      if (!born) return;
      // The bar nearest to the table's near side is the voice now; the sound runs up both sides of the ring.
      const { level } = clip;
      const at = (k: number) => mix(z[0], z[1], k) * (level.length - 1);
      const heard = line < 0 ? 0 : at(seg(t, SPEECH[line].from, SPEECH[line].length));
      const played = at(voice.z);
      const d = ringPath((bar) => {
        const away = Math.abs(((bar - BARS / 4 + BARS * 1.5) % BARS) - BARS / 2) * 0.34;
        const loud = (told && told * (0.05 + 0.95 * levelAt(level, heard - away))) + (lit[i] && lit[i] * (0.12 + 0.88 * levelAt(level, played - away)));
        return loud + swell * 0.16;
      });
      attr(still, "d", d);
      if (on || swell) attr(live, "d", d);
    });

    // The captions stay centred on what has been said so far.
    const centre = (k: number) => g.captionsH / 2 - (g.captionBoxes[Math.max(0, k - 1)].top + g.captionBoxes[k].bottom) / 2;
    const y = mix(mix(centre(0), centre(1), io(seg(t, SPEECH[1].from - 0.55, 0.6))), centre(2), io(seg(t, SPEECH[2].from - 0.15, 0.45)));
    move(captions, 0, y - inn(seg(leave, 0, 0.35)) * 40);
    fade(captions, (1 - seg(leave, 0, 0.32)) * (1 - seg(any, 0, 0.5)));
    says.forEach((el, i) => fade(el, seg(lit[i], 0.5, 0.5)));
    lines.forEach(({ el, who, words: said }, k) => {
      const { from, length } = SPEECH[k];
      const { voice: clip, z } = SEATS[LINES[k]];
      const next = SPEECH[k + 1];
      const after = SPEECH[k + 2];
      // Two lines at a time: what was just said stays, quieter, and the one before it goes.
      fade(el, (next ? 1 - 0.45 * seg(t, next.from - 0.4, 0.5) : 1) * (after ? 1 - seg(t, after.from - 0.3, 0.35) : 1));
      fade(who, seg(t, from - 0.3, 0.3));
      said.forEach((w, n) => {
        const at = from + (Math.max(0, clip.words[n] / clip.seconds - z[0]) / (z[1] - z[0])) * length;
        const a = out(seg(t, at, 0.3));
        fade(w, a);
        move(w, 0, (1 - a) * 10);
      });
    });
  };

  /* Pointing at people: with the mouse, with the keyboard focus, or with a tap. */
  let resting = false;
  let shown: number | null = null;
  let mouse: { x: number; y: number } | null = null;
  const by = { mouse: null as number | null, tap: null as number | null, focus: null as number | null };
  let light: gsap.core.Tween | null = null;
  let speaking: gsap.core.Tween | null = null;
  let hinting: gsap.core.Tween | null = null;
  let met = false; // somebody has been pointed at: no more hints
  const repaint = () => resting && paintRoom(TO_SCORE);

  const point = () => {
    const next = by.mouse ?? by.tap ?? by.focus;
    if (!resting || next === shown) return;
    shown = next;
    light?.kill();
    speaking?.kill();
    light = gsap.to(lit, { ...Object.fromEntries(lit.map((_, i) => [i, i === next ? 1 : 0])), duration: 0.32, ease: "power1.inOut", onUpdate: repaint });
    if (next === null) return;
    met = true;
    hinting?.kill();
    hint.p = 0;
    voice.z = 0;
    const { voice: clip, z } = SEATS[next];
    speaking = gsap.to(voice, { z: 1, duration: clip.seconds * (z[1] - z[0]) * 1.15, ease: "none", repeat: -1, repeatDelay: 0.9, delay: 0.1, onUpdate: repaint });
  };
  /* On at the scene's rest, off again before the first frame that leaves it. */
  const rest = (on: boolean) => {
    if (on === resting) return;
    resting = on;
    seats.forEach(({ touch }) => (touch.style.visibility = on ? "visible" : ""));
    light?.kill();
    speaking?.kill();
    hinting?.kill();
    shown = by.mouse = by.tap = by.focus = null;
    lit.fill(0);
    hint.p = 0;
    if (!on) return;
    if (!met) hinting = gsap.to(hint, { p: 1, duration: 3.2, ease: "none", delay: 1, repeat: 2, repeatDelay: 4, onUpdate: repaint });
    // The mouse may have been waiting here while the scene played.
    requestAnimationFrame(() => {
      if (!resting || !mouse) return;
      const under = document.elementFromPoint(mouse.x, mouse.y);
      const i = seats.findIndex(({ touch }) => touch === under);
      if (i >= 0) by.mouse = i;
      point();
    });
  };
  const listen = (signal: AbortSignal) => {
    const on = { signal };
    root.addEventListener("pointermove", (e) => (mouse = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null), on);
    root.addEventListener("pointerleave", () => (mouse = null), on);
    seats.forEach(({ touch }, i) => {
      let pointer = "";
      const enter = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        by.mouse = i;
        point();
      };
      touch.addEventListener("pointerenter", enter, on);
      touch.addEventListener(
        "pointerleave",
        (e) => {
          if (e.pointerType !== "mouse" || by.mouse !== i) return;
          by.mouse = null;
          point();
        },
        on,
      );
      touch.addEventListener("pointerdown", (e) => (pointer = e.pointerType), on);
      touch.addEventListener(
        "click",
        () => {
          // A finger or a key turns it on and off. For the mouse, pointing was enough.
          if (pointer !== "mouse") by.tap = shown === i ? null : i;
          if (by.tap === null) by.focus = null;
          pointer = "";
          point();
        },
        on,
      );
      touch.addEventListener(
        "focus",
        () => {
          if (!touch.matches(":focus-visible")) return;
          by.focus = i;
          by.tap = null;
          point();
        },
        on,
      );
      touch.addEventListener(
        "blur",
        () => {
          by.focus = by.tap = null;
          point();
        },
        on,
      );
      touch.addEventListener(
        "keydown",
        (e) => {
          if (e.key === " " || e.key === "Enter") e.stopPropagation(); // it presses the button, it does not scroll the page
        },
        on,
      );
    });
    const away = () => {
      by.tap = by.focus = null;
      point();
    };
    window.addEventListener("pointerdown", (e) => seats.some(({ touch }) => touch === e.target) || away(), on);
    window.addEventListener("keydown", (e) => e.key === "Escape" && away(), on);
  };

  /* 3. The score counts while a line is drawn through the four areas it is made of. */
  const DRAW = { from: TO_SCORE + 0.95, length: 1.8 };
  const reach = (x: number) => DRAW.from + (DRAW.length * Math.acos(1 - 2 * x)) / Math.PI; // when the line gets to x
  const roll = (which: number, value: number, y: number) => {
    // A figure rests on each whole number and turns late, so a pause in the scroll rarely stops between two.
    const whole = Math.floor(value + 1e-4);
    const ones = (whole % 10) + soft(seg(value - whole, 0.55, 0.45));
    const tens = Math.floor(whole / 10) + (ones > 9 ? ones - 9 : 0);
    css(scores[which][0], `translateY(${(-tens * 0.9).toFixed(4)}em)`);
    css(scores[which][1], `translateY(${(-ones * 0.9).toFixed(4)}em)`);
    fade(scores[which][0], clamp(tens));
    move(scoreRows[which], (clamp(tens) - 1) * g.figure, y); // below ten the one figure stands at the margin
  };
  const paintScore = (t: number) => {
    const drawn = soft(seg(t, DRAW.from, DRAW.length));
    const go = io(seg(t, TO_RUNS + 0.1, 0.7));
    const quiet = 1 - seg(t, TO_RUNS, 0.25);
    const from = TO_SCORE + 0.55;
    fade(scoreRows[0], t < TO_RUNS ? seg(t, from, 0.3) : 0);
    roll(0, 64 * gentle(seg(t, DRAW.from - 0.05, DRAW.length)), (1 - out(seg(t, from, 0.45))) * 40);
    fade(notes[0], seg(t, TO_SCORE + 2.7, 0.3) * quiet);
    move(notes[0], 0, (1 - out(seg(t, TO_SCORE + 2.7, 0.4))) * 16);

    // The line, then its flight into the first of the three runs.
    const a = g.plotBox;
    const b = g.minis[0];
    const box = { x: mix(0, b.x - a.x, go), y: mix(0, b.y - a.y, go), w: mix(a.w, b.w, go), h: mix(a.h, b.h, go) };
    attr(tracePathEl, "d", tracePath(0, box.w, box.h, box.x, box.y));
    const step = drawn * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(step));
    const far = mix(g.lengths[i], g.lengths[i + 1], step - i) / g.lengths[STEPS];
    dash(tracePathEl, far >= 1 ? "none" : `${far.toFixed(5)} 2`);
    const settled = t >= TO_RUNS + 1.3;
    fade(trace, drawn > 0 && !settled ? 1 : 0);
    move(head, drawn * a.w, (1 - profile(0, drawn)) * a.h, 0.4 + 0.6 * seg(drawn, 0, 0.03));
    fade(head, seg(drawn, 0, 0.02) * (1 - seg(t, DRAW.from + DRAW.length, 0.15)));

    areas.forEach(({ dot, value }, k) => {
      const fix = fixes[k];
      const low = fix.hasChildNodes(); // only a low area has something to fix
      const x = areaX(k);
      const y = 1 - profile(0, x);
      const land = seg(t, reach(x), 0.34);
      move(dot, box.x + x * box.w - x * a.w, box.y + y * box.h - y * a.h, Math.max(0, back(seg(land, 0, 0.6))) * mix(1, 0.7, go));
      fade(dot, land > 0 && !settled ? (low ? 1 : quiet) : 0);
      fade(value, seg(land, 0.1, 0.4) * quiet);
      move(value, 0, (1 - out(seg(land, 0.1, 0.7))) * 10);
      fade(fix, seg(land, 0.35, 0.45));
      move(fix, 0, (1 - out(seg(land, 0.35, 0.65))) * 10);
      css(posts[k], `scaleY(${out(seg(t, TO_SCORE + 0.82 + k * 0.05, 0.5)).toFixed(3)})`);
      fade(posts[k], t >= TO_SCORE + 0.82 ? quiet : 0);
    });

    const floor = g.runsAt.y + g.runsAt.h - g.axisBox.y - g.axisBox.h;
    fade(axis, t >= TO_SCORE + 0.95 ? 1 - seg(t, TO_RUNS + 0.9, 0.3) : 0);
    move(axis, 0, floor * go);
    fade(names, seg(t, TO_SCORE + 0.85, 0.3) * quiet);
    fade(axisLabel, seg(t, TO_SCORE + 0.85, 0.3) * quiet);
  };

  /* 4. Three runs. */
  const rise = [TO_RUNS + 0.55, TO_RUNS + 1.25, TO_RUNS + 1.85];
  const paintRuns = (t: number) => {
    fade(scoreRows[1], t >= TO_RUNS ? 1 : 0);
    roll(1, 64 + 11 * io(seg(t, rise[1], 0.55)) + 7 * io(seg(t, rise[2], 0.55)), 0);
    fade(notes[1], seg(t, rise[2] + 0.4, 0.3));
    move(notes[1], 0, (1 - out(seg(t, rise[2] + 0.4, 0.4))) * 16);
    runs.forEach(({ el, svg, dots }, i) => {
      css(el, `translateY(${((1 - out(seg(t, rise[i], 0.62))) * 101).toFixed(2)}%)`);
      const settled = i > 0 || t >= TO_RUNS + 1.3;
      const drawn = i ? soft(seg(t, rise[i] + 0.18, 0.55)) : 1;
      fade(svg, settled ? seg(drawn, 0, 0.02) : 0);
      dash(svg.firstElementChild as SVGElement, drawn >= 1 ? "none" : `${drawn.toFixed(4)} 2`);
      dots.forEach((dot) => {
        fade(dot, settled ? 1 : 0);
        css(dot, `scale(${i ? Math.max(0, back(seg(t, rise[i] + 0.2 + 0.5 * areaX(Number(dot.dataset.dot)), 0.2))).toFixed(3) : 1})`);
      });
    });
  };

  const SCENES = [
    { from: -1, to: TO_ROOM + 1.3, paint: paintBrief },
    { from: TO_ROOM + 0.02, to: TO_SCORE + 0.96, paint: paintRoom },
    { from: TO_SCORE + 0.4, to: TO_RUNS + 1.31, paint: paintScore },
    { from: TO_RUNS, to: 99, paint: paintRuns },
  ];
  let now = 0;
  const paint = (time: number) => {
    now = time;
    const t = scripted(time);
    rest(Math.abs(time - ROOM_REST) < 0.002);
    const live = time > 0 && time < FILM_LENGTH;
    if (changed(root, "live", String(live))) root.toggleAttribute("data-live", live);
    paintWords(t);
    SCENES.forEach(({ from, to, paint: scene }, i) => {
      const on = t >= from && t < to;
      fade(stages[i], on ? 1 : 0);
      if (on) scene(t);
    });
  };

  const start = () => {
    fit();
    paint(now);
  };

  // While the scenes are stacked nothing is painted. When that starts (reduced motion switched on, a very
  // low window) or the page leaves, everything goes back to the finished markup. The parent's GSAP
  // context owns this one, so its clean-up runs ours.
  let live = false;
  gsap.matchMedia().add(LIVE, () => {
    live = true;
    typed = [-1, -1, -1];
    start();
    let first = true;
    const watch = new ResizeObserver(() => {
      if (first) first = false;
      else start();
    });
    watch.observe(root);
    // The day of the meeting is filled in by the browser: the caret has to know the new letters.
    const reread = new MutationObserver(() => start());
    reread.observe(rows[0].value, { characterData: true, childList: true, subtree: true });
    const ears = new AbortController();
    listen(ears.signal);
    document.fonts?.ready.then(() => live && start());
    return () => {
      live = false;
      watch.disconnect();
      reread.disconnect();
      ears.abort();
      rest(false);
      restore(root);
      counted.textContent = String(SLIDES);
    };
  });

  // GSAP sets this property like any other, so the frame is right after every seek, jump and refresh.
  const clock = {
    get t() {
      return now;
    },
    set t(value: number) {
      now = value;
      if (live) paint(value);
    },
  };
  return tl.fromTo(clock, { t: 0 }, { t: FILM_LENGTH, duration: FILM_LENGTH, ease: "none" }, tl.duration());
}
