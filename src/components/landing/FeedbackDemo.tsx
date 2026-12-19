"use client";

import type { CSSProperties } from "react";
import { Stage } from "@/components/stageshow/stage";
import type { Act } from "@/components/stageshow/act";
import { Count } from "@/components/stageshow/motion/Count";
import styles from "./FeedbackDemo.module.css";

/*
  The feedback card on the landing page, as a short story (Stageshow kit, src/components/stageshow).
  Played once when it scrolls into view: the card is scoring, the four scores fill in turn,
  the pill turns to "Ready 82", and the three fixes resolve from placeholder lines, fix 1 with the
  moments in the transcript it comes from. The poster (reduced motion, screenshots) is the finished card.
*/

type S = { filled: number; ready: boolean; score: number; fixes: boolean };

const START: S = { filled: 0, ready: false, score: 0, fixes: false };
const DONE: S = { filled: 4, ready: true, score: 82, fixes: true };

const SCORES = [
  { label: "Message coverage", value: 90 },
  { label: "Answers to hard questions", value: 74 },
  { label: "Delivery", value: 81 },
  { label: "Timing", value: 88 },
];

const FIXES = [
  "Lead with the payback number. The CFO asked for it twice.",
  "Cut slide 7. You spent 4 minutes on it and it is not in your key messages.",
  "Slow down in the first minute: 182 words per minute, aim for 150.",
];

const script = async (a: Act<S>) => {
  await a.wait(500);
  a.mark("score");
  // Each score starts a beat after the one above it.
  for (let n = 1; n <= SCORES.length; n++) {
    a.put({ filled: n });
    await a.wait(160);
  }
  await a.wait(1100);
  a.mark("ready");
  a.put({ ready: true, score: 82 });
  await a.wait(1100);
  a.mark("fixes");
  a.put({ fixes: true });
};

const at = (n: number) => ({ "--n": n }) as CSSProperties;

export function FeedbackDemo() {
  return (
    <Stage<S>
      width={520}
      height={468}
      compact={{ below: 400, width: 358, height: 584 }}
      initial={START}
      poster={DONE}
      play="once"
      script={script}
      className={styles.demo}
    >
      {(s) => {
        return (
          <>
            <div className={styles.card} data-target="card">
              <div className={styles.head}>
                <div className={styles.title}>
                  <span className={styles.strong}>Q3 board review</span>
                  <span className={styles.muted}> · Run 3</span>
                </div>
                <span className={styles.pill} data-ready={s.ready || undefined}>
                  {/* Both labels share one box (the wider one) and crossfade, so nothing pops. */}
                  <span className={styles.pillState} data-on={!s.ready || undefined}>
                    Scoring
                  </span>
                  <span className={styles.pillState} data-on={s.ready || undefined}>
                    Ready <Count value={s.score} duration={800} className={styles.pillScore} />
                  </span>
                </span>
              </div>

              <ul className={styles.scores} aria-label="Score breakdown">
                {SCORES.map((row, n) => {
                  const on = s.filled > n;
                  return (
                    <li key={row.label} className={styles.score}>
                      <span className={styles.label}>{row.label}</span>
                      <span className={styles.track}>
                        <span
                          className={styles.fill}
                          data-on={on || undefined}
                          style={{ "--v": row.value / 100 } as CSSProperties}
                        />
                      </span>
                      <Count value={on ? row.value : 0} duration={900} className={styles.value} data-on={on || undefined} />
                    </li>
                  );
                })}
              </ul>

              {/* The fixes area is there from the first frame as placeholder lines at the
                  text's own size, so the card never changes height; each fix resolves in turn. */}
              <div className={styles.fixes}>
                <div className={styles.fixesTitle}>Top 3 fixes</div>
                <ol className={styles.fixList}>
                  {FIXES.map((fix, n) => (
                    <li key={fix} className={styles.fix} data-in={s.fixes || undefined} style={at(n)}>
                      <span className={styles.num} data-first={n === 0 || undefined}>
                        {n + 1}
                      </span>
                      <span className={styles.fixBody}>
                        <span className={styles.skeleton} aria-hidden="true" />
                        <span className={styles.fixText}>
                          {fix}
                          {n === 0 && <span className={styles.evidence}>Heard at 06:12 and 09:40</span>}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

          </>
        );
      }}
    </Stage>
  );
}
