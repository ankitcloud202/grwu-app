import { VOICES, type Voice } from "./voices";

/*
  Sample content of the product film, and the shapes that both the server markup and the timeline draw.
  It must stay true to the product: an audience has at most three people, a result has the four areas of
  the feedback screen (components/feedback/FeedbackView.tsx) with the weights in lib/server/sessions.ts
  (30, 30, 20, 20), and an area under 75 is shown as a low one.
*/

export const MEETING = "Q3 board review,";
/** The longest day the second line can have. */
export const LONGEST = "Wednesday 10:00".length;
export const MUST_LAND = ["Churn is falling.", "Hiring holds to plan.", "Fund it this quarter."];

/*
  The room. `u` is a chair's place along the table's edge, anticlockwise from the far right corner. When
  the edge is laid flat the four chairs are evenly spaced, and stand where the four areas of the score are.
  Positions are fractions of the room's box.
*/
export const TABLE = { x: 0.5, y: 0.49, rx: 0.335, ry: 0.34 };
/* The page does not play this one, so its shape is kept here. */
const INVESTOR: Voice = {
  text: "Why should we fund this now, and not next quarter?",
  seconds: 2.88,
  words: [0.08, 0.27, 0.59, 0.74, 0.97, 1.21, 1.57, 1.76, 1.95, 2.19],
  level: [0.0, 0.04, 0.51, 0.66, 0.65, 0.56, 0.23, 0.23, 0.36, 0.7, 0.21, 0.31, 0.91, 0.69, 0.1, 0.03, 0.04, 0.76, 0.77, 0.78, 0.64, 0.41, 0.83, 0.27, 0.04, 0.05, 0.48, 0.59, 0.67, 0.66, 0.54, 0.36, 0.2, 0.09, 0.05, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.03, 0.48, 0.91, 0.93, 1, 0.87, 0.43, 0.06, 0.38, 0.81, 0.73, 0.18, 0.08, 0.06, 0.05, 0.03, 0.07, 0.48, 0.74, 0.41, 0.25, 0.08, 0.13, 0.19, 0.06, 0.02, 0.0],
};
type Seat = {
  name: string;
  u: number;
  says: string;
  /** The shape of a real recording: the ring moves with it. */
  voice: Voice;
  /** How far into the clip the line starts and ends, 0 to 1. You are cut off, so yours ends early. */
  z: [from: number, to: number];
  /** A generated portrait (public/landing/people): nobody real. You have none. */
  face?: string;
};
export const SEATS: Seat[] = [
  { name: "CFO", u: 0.125, says: "What if adoption is half of plan?", voice: VOICES["r-cfo"], z: [0, 1], face: "/landing/people/cfo.webp" },
  { name: "Chair", u: 0.375, says: "Sorry. Who owns that number?", voice: VOICES["r-people"], z: [0.1, 0.75], face: "/landing/people/chair.webp" },
  { name: "Investor", u: 0.875, says: "Why should we fund this now, and not next quarter?", voice: INVESTOR, z: [0, 1], face: "/landing/people/investor.webp" },
  { name: "You", u: 0.625, says: "We planned for seventy per cent, and", voice: VOICES["tough-0"], z: [0.02, 0.62] },
];
export const YOU = 3;
export const CUTS_IN = 1;

const round = (n: number, digits = 2) => Number(n.toFixed(digits));

/** A point on the table's edge. `turn` rotates the table, so it opens at its far side. */
export function rim(u: number, turn = 0) {
  const a = -Math.PI / 4 - (turn * Math.PI) / 4 - u * Math.PI * 2;
  return { x: round(TABLE.x + TABLE.rx * Math.cos(a), 4), y: round(TABLE.y + TABLE.ry * Math.sin(a), 4) };
}

/* Who speaks while the scene plays, in this order. */
export const LINES = [0, YOU, CUTS_IN];

/* A voice as a ring: radial bars, loudest towards the bottom, in a box from -170 to 170. */
export const BARS = 60;
const RADIUS = 104;
const SPOKES = Array.from({ length: BARS }, (_, i) => {
  const a = (i / BARS) * Math.PI * 2;
  return { x: Math.cos(a), y: Math.sin(a) };
});
export function ringPath(loudness: (bar: number) => number) {
  let d = "";
  for (let i = 0; i < BARS; i++) {
    const { x, y } = SPOKES[i];
    const end = RADIUS + 5 + loudness(i) * 50;
    d += `M${(x * RADIUS).toFixed(1)} ${(y * RADIUS).toFixed(1)}L${(x * end).toFixed(1)} ${(y * end).toFixed(1)}`;
  }
  return d;
}

/* The four areas of a score, in the feedback screen's order, and what was wrong the first time. */
export const AREAS = [
  { name: "Message coverage", fix: "No ask yet" },
  { name: "Answers", fix: "Churn, four numbers" },
  { name: "Delivery", fix: null },
  { name: "Timing", fix: "Hiring plan, too fast" },
];
export const GOOD = 75;

/*
  Three runs, one thing fixed each time. Coverage is messages landed out of three: two, then all.
  0.3 x coverage + 0.3 x answers + 0.2 x delivery + 0.2 x timing gives 64, 75 and 82.
*/
export const RUNS = [
  { score: 64, change: "First run", areas: [67, 52, 78, 64] },
  { score: 75, change: "The ask, up front", areas: [100, 52, 78, 69] },
  { score: 82, change: "Churn, in one number", areas: [100, 75, 78, 69] },
];

/** Where area k stands along the drawing, 0 to 1. */
export const areaX = (k: number) => k / (AREAS.length - 1);
/** Height of a score in the drawing: 0 is the lower edge (42), 1 the upper edge (102). */
const height = (score: number) => (score - 42) / 60;

/** The height of a run's line at x: it passes through each area's own score. */
export function profile(run: number, x: number) {
  const { areas } = RUNS[run];
  const at = Math.min(1, Math.max(0, x)) * (areas.length - 1);
  const i = Math.min(areas.length - 2, Math.floor(at));
  const t = at - i;
  return height(areas[i] + (areas[i + 1] - areas[i]) * t * t * (3 - 2 * t));
}

/* The same line as a path, for a box of any size. */
export const STEPS = 96;
export function tracePath(run: number, width: number, boxHeight: number, left = 0, top = 0) {
  let d = "";
  for (let i = 0; i <= STEPS; i++) {
    const x = i / STEPS;
    d += `${i ? "L" : "M"}${(left + x * width).toFixed(1)} ${(top + (1 - profile(run, x)) * boxHeight).toFixed(1)}`;
  }
  return d;
}
