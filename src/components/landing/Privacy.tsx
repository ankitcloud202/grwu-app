"use client";

import { useState } from "react";
import { LockSimple } from "@phosphor-icons/react";
import { Reveal } from "@/components/motion/Reveal";
import theme from "./theme.module.css";
import styles from "./Privacy.module.css";

/* The owner's team activity, as on the dashboard: how often people practise, and a score only when it is shared. */
const TEAM = [
  { name: "Priya Shah", runs: "3 runs", last: "Tue", ready: 78 },
  { name: "Jonas Lind", runs: "6 runs", last: "Wed" },
  { name: "Maya Ruiz", runs: "2 runs", last: "Mon", ready: 61 },
];

/** What always leaves your hands, the one thing you decide, and what never does, around the owner's own view. */
export function Privacy() {
  const [shared, setShared] = useState(false);

  return (
    <section id="privacy" data-at="1430" data-tone="day" className={`${theme.light} ${theme.pad} ${theme.screen}`}>
      <Reveal className={styles.privacy}>
        <div className={styles.words}>
          <h2 className={theme.h2}>Your bad takes stay yours.</h2>
          <p className={theme.lead}>Your team owner sees that you practised. You choose, run by run, whether to share your score.</p>
        </div>

        <div className={styles.piece}>
          <p className={styles.fixed}>
            <span>You practised</span>
            <span>Always</span>
          </p>
          <button type="button" role="switch" aria-checked={shared} className={styles.switch} onClick={() => setShared(!shared)}>
            <span>Share this run&apos;s score</span>
            <span className={styles.knob} />
          </button>

          <div className={styles.owner}>
            <h3 className={styles.seen}>
              What your owner sees
              <span>Team activity, last 30 days</span>
            </h3>
            <ul>
              <li className={styles.you}>
                <Member name="Alex Morgan" note="You" runs="4 runs" last="Wed" />
                {/* The two pills share one place: the score rolls in over the lock, and back. */}
                <span className={styles.roll} data-shared={shared || undefined}>
                  <span className={styles.pill} aria-hidden={shared}>
                    <LockSimple size={14} aria-hidden="true" />
                    Private
                  </span>
                  <span className={`${styles.pill} ${styles.sky}`} aria-hidden={!shared}>
                    Ready 82
                  </span>
                </span>
              </li>
              {TEAM.map(({ ready, ...member }) => (
                <li key={member.name}>
                  <Member {...member} />
                  {ready ? (
                    <span className={`${styles.pill} ${ready >= 75 ? styles.sky : styles.pink}`}>Ready {ready}</span>
                  ) : (
                    <span className={styles.pill}>
                      <LockSimple size={14} aria-hidden="true" />
                      Private
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <p className={styles.fixed}>
            <span>Your recording and transcript</span>
            <span>
              <LockSimple size={16} aria-hidden="true" />
              Never
            </span>
          </p>
          <p className="sr-only" role="status">
            {shared ? "Your owner sees that you practised, and your score: 82." : "Your owner sees only that you practised."}
          </p>
        </div>
      </Reveal>
    </section>
  );
}

function Member({ name, note, runs, last }: { name: string; note?: string; runs: string; last: string }) {
  return (
    <>
      <span className={styles.initials} aria-hidden="true">
        {name.split(" ").map((w) => w[0])}
      </span>
      <span className={styles.member}>
        <b>
          {name}
          {note && <span> {note}</span>}
        </b>
        <span>
          {runs}, last {last}
        </span>
      </span>
    </>
  );
}
