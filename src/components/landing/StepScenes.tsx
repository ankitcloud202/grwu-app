"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import { Check } from "@phosphor-icons/react";
import { Stage } from "@/components/stageshow/stage";
import type { Act } from "@/components/stageshow/act";
import { Count } from "@/components/stageshow/motion/Count";
import styles from "./StepScenes.module.css";

/*
  Three short scenes for "How it works" (Stageshow kit, src/components/stageshow), one per card,
  each played once when its card scrolls into view. Every scene ends on the state that tells the
  story, which is also the poster for reduced motion. Pointing at a card plays its scene again
  (StepCard remounts the Stage).

    Brief      the meeting name types itself, the audience chips pop in, the deck uploads.
    Rehearse   the CFO asks, you start to answer, the CFO interrupts with the follow-up.
    Readiness  the score climbs from the first run, the meters fill, the gain and the top fix land.
*/

const SIZE = { width: 300, height: 336 };
const v = (n: number) => ({ "--v": n }) as CSSProperties;

/* ---------- 1. Brief ---------- */

type Brief = { meeting: string; focus: boolean; chips: number; upload: number; done: boolean };
const BRIEF_START: Brief = { meeting: "", focus: true, chips: 0, upload: 0, done: false };
const BRIEF_DONE: Brief = { meeting: "Q3 board review", focus: false, chips: 3, upload: 1, done: true };
const AUDIENCE = ["CFO", "Chair", "45 min"];

const briefScript = async (a: Act<Brief>) => {
  await a.wait(500);
  await a.type("meeting", "Q3 board review", { interval: 55 });
  await a.wait(350);
  a.put({ focus: false });
  for (let n = 1; n <= AUDIENCE.length; n++) {
    a.put({ chips: n });
    await a.wait(200);
  }
  await a.wait(300);
  a.put({ upload: 1 });
  await a.wait(1200);
  a.put({ done: true });
};

export function BriefScene() {
  return (
    <Stage<Brief> {...SIZE} initial={BRIEF_START} poster={BRIEF_DONE} play="once" script={briefScript} className={styles.stage}>
      {(s) => (
        <div className={styles.scene}>
          <div className={styles.panel}>
            <span className={styles.label}>Meeting</span>
            <div className={styles.field} data-focus={s.focus || undefined}>
              {s.meeting}
              {s.focus && <i className={styles.caret} aria-hidden="true" />}
            </div>
            <span className={styles.label}>Audience</span>
            <div className={styles.chips}>
              {AUDIENCE.map((c, i) => (
                <span className={styles.chip} data-on={s.chips > i || undefined} key={c}>{c}</span>
              ))}
            </div>
            <div className={styles.file}>
              <span>Q3-deck.pdf</span>
              <span className={styles.track}><i style={v(s.upload)} /></span>
              <span className={styles.tick} data-on={s.done || undefined}><Check size={12} weight="bold" aria-hidden="true" /></span>
            </div>
          </div>
        </div>
      )}
    </Stage>
  );
}

/* ---------- 2. Rehearse ---------- */

const QUESTION = "What happens if adoption is half of that?".split(" ");
const FOLLOW = "And who owns that number?".split(" ");
type Rehearse = { asked: number; talking: boolean; you: string; youOn: boolean; interrupt: boolean; follow: number };
const REH_START: Rehearse = { asked: 0, talking: false, you: "", youOn: false, interrupt: false, follow: 0 };
const REH_DONE: Rehearse = { asked: QUESTION.length, talking: false, you: "We planned for seventy per cent, and", youOn: true, interrupt: true, follow: FOLLOW.length };

const rehearseScript = async (a: Act<Rehearse>) => {
  await a.wait(500);
  a.put({ talking: true });
  for (let n = 1; n <= QUESTION.length; n++) {
    a.put({ asked: n });
    await a.wait(120);
  }
  a.put({ talking: false });
  await a.wait(600);
  a.put({ youOn: true });
  await a.type("you", "We planned for seventy per cent, and", { interval: 45 });
  await a.wait(200);
  a.put({ interrupt: true, talking: true });
  await a.wait(300);
  for (let n = 1; n <= FOLLOW.length; n++) {
    a.put({ follow: n });
    await a.wait(130);
  }
  a.put({ talking: false });
};

export function RehearseScene() {
  return (
    <Stage<Rehearse> {...SIZE} initial={REH_START} poster={REH_DONE} play="once" script={rehearseScript} className={styles.stage}>
      {(s) => (
        <div className={styles.scene}>
          <div className={styles.panel}>
            <div className={styles.speaker}>
              <span className={styles.avatar}><Image src="/avatars/dana.jpg" alt="" fill sizes="24px" /></span>
              <span className={styles.who}>Dana · CFO</span>
              <span className={styles.bars} data-talking={s.talking || undefined} aria-hidden="true"><i /><i /><i /><i /><i /></span>
            </div>
            <p className={styles.line}>
              <b>CFO</b>
              <span>
                {QUESTION.map((w, i) => (
                  <span className={styles.word} data-on={s.asked > i || undefined} key={i}>{w} </span>
                ))}
              </span>
            </p>
            <p className={`${styles.line} ${styles.you}`}>
              <b>You</b>
              <span>
                {s.youOn && s.you}
                {s.youOn && !s.interrupt && <i className={styles.caret} aria-hidden="true" />}
                <span className={styles.interrupt} data-on={s.interrupt || undefined}>Interrupts</span>
              </span>
            </p>
            <p className={styles.line}>
              <b>{s.follow > 0 ? "CFO" : ""}</b>
              <span>
                {FOLLOW.map((w, i) => (
                  <span className={styles.word} data-on={s.follow > i || undefined} key={i}>{w} </span>
                ))}
              </span>
            </p>
          </div>
        </div>
      )}
    </Stage>
  );
}

/* ---------- 3. Readiness ---------- */

const METERS = [
  { label: "Message coverage", value: 90, low: false },
  { label: "Hard questions", value: 74, low: true },
  { label: "Timing", value: 88, low: false },
];
type Ready = { score: number; filled: number; delta: boolean };
const READY_START: Ready = { score: 64, filled: 0, delta: false };
const READY_DONE: Ready = { score: 82, filled: 3, delta: true };

const readyScript = async (a: Act<Ready>) => {
  await a.wait(500);
  a.put({ score: 82 });
  for (let n = 1; n <= METERS.length; n++) {
    a.put({ filled: n });
    await a.wait(180);
  }
  await a.wait(900);
  a.put({ delta: true });
};

export function ReadyScene() {
  return (
    <Stage<Ready> {...SIZE} initial={READY_START} poster={READY_DONE} play="once" script={readyScript} className={styles.stage}>
      {(s) => (
        <div className={styles.scene}>
          <div className={styles.panel}>
            <div className={styles.scoreRow}>
              <Count value={s.score} duration={1100} className={styles.scoreBig} />
              <span className={styles.scoreMeta}>
                <b>Ready</b>
                <span className={styles.delta} data-on={s.delta || undefined}>+18 since run 1</span>
              </span>
            </div>
            <div className={styles.meters}>
              {METERS.map((m, i) => (
                <div className={`${styles.meter} ${m.low ? styles.low : ""}`} key={m.label}>
                  <span>{m.label}</span>
                  <span className={styles.n}>{m.value}</span>
                  <span className={styles.track}><i style={{ ...v(s.filled > i ? 1 : 0), "--w": `${m.value}%` } as CSSProperties} /></span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Stage>
  );
}
