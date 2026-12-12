"use client";

import { useSyncExternalStore } from "react";
import styles from "./composer.module.css";

/*
  A short hello above "What are you getting ready for?", in the user's own time of day, the way
  chat apps greet you: "Good morning, Ankit." over breakfast, "Up late, Ankit?" after midnight,
  a nod to Friday. It is worked out in the browser (the server does not know the user's clock):
  the server sends an empty line of the same height, and the words fade in after hydration.
  The choice changes with the hour and the day, never on a re-render.
*/

type Moment = { day: number; hour: number; seed: number };
type Line = (name: string) => string;

/* ", Ankit" when there is a name; nothing when there is not. */
const to = (name: string) => (name ? `, ${name}` : "");

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function linesFor({ day, hour }: Moment): Line[] {
  const weekend = day === 0 || day === 6;
  if (hour < 5) return [(n) => `Up late${to(n)}?`, (n) => `Burning the midnight oil${to(n)}?`, (n) => `Still up${to(n)}?`];
  if (hour < 7) return [(n) => `Early start${to(n)}.`, (n) => `Up with the sun${to(n)}?`];
  if (weekend && hour < 21) return [(n) => `Weekend prep${to(n)}?`, (n) => `Happy ${DAYS[day]}${to(n)}.`];
  if (hour < 12) {
    const morning: Line[] = [(n) => `Good morning${to(n)}.`];
    if (day === 1) morning.push((n) => `Happy Monday${to(n)}.`);
    if (day === 5) morning.push((n) => `Happy Friday${to(n)}.`);
    return morning;
  }
  if (hour < 17) {
    const afternoon: Line[] = [(n) => `Good afternoon${to(n)}.`];
    if (day === 5) afternoon.push((n) => `Happy Friday${to(n)}.`);
    return afternoon;
  }
  if (hour < 21) return [(n) => `Good evening${to(n)}.`];
  return [(n) => `Evening${to(n)}.`, (n) => `Working late${to(n)}?`];
}

export function greetingFor(moment: Moment, name: string) {
  const lines = linesFor(moment);
  return lines[moment.seed % lines.length](name);
}

/* The moment as a string, so React can tell when it changes: the same all through an hour. */
function snapshot() {
  const now = new Date();
  const dayOfYear = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000);
  return `${now.getDay()}|${now.getHours()}|${dayOfYear * 24 + now.getHours()}`;
}

function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

export function Greeting({ name }: { name?: string }) {
  const key = useSyncExternalStore(subscribe, snapshot, () => "");
  const first = name?.trim().split(/\s+/)[0] ?? "";
  const [day, hour, seed] = key.split("|").map(Number);
  const text = key ? greetingFor({ day, hour, seed }, first) : "";
  return (
    <p className={styles.greeting} data-ready={text ? true : undefined}>
      {text || " "}
    </p>
  );
}
