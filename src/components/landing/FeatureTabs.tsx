"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { FileArrowUp, Gauge, LockSimple, UsersThree } from "@phosphor-icons/react";
import { AudienceScene, DeckScene, FeedbackScene, PrivateScene } from "./FeatureScenes";
import styles from "./FeatureTabs.module.css";

/*
  The product section: four feature rows on the left, one animated scene on the right.
  The rows advance on their own (a thin progress line under the active row shows the
  timer) while the section is on screen; a click on any row jumps to it and restarts the
  timer. Each scene plays once when it mounts and holds its final frame until the next
  row takes over. With reduced motion nothing advances by itself: the rows are plain tabs.
*/

const DURATION = 7500;

const TABS = [
  { icon: FileArrowUp, title: "Your real deck", text: "Upload the slides. The panel asks about them.", scene: DeckScene },
  { icon: UsersThree, title: "Your real audience", text: "CFO, buyer, or board, built from your brief.", scene: AudienceScene },
  { icon: Gauge, title: "Feedback in a minute", text: "A readiness score and your top three fixes.", scene: FeedbackScene },
  { icon: LockSimple, title: "Private by default", text: "You choose what your team owner sees.", scene: PrivateScene },
];

export function FeatureTabs() {
  const root = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [run, setRun] = useState(0);
  const [live, setLive] = useState(false);

  // Advance only while the section is on screen and motion is welcome.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let seen = false;
    const update = () => setLive(seen && !mq.matches);
    const io = new IntersectionObserver(
      ([entry]) => {
        seen = entry.isIntersecting;
        update();
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    mq.addEventListener("change", update);
    return () => {
      io.disconnect();
      mq.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % TABS.length), DURATION);
    return () => clearTimeout(t);
  }, [active, run, live]);

  const choose = (n: number) => {
    setActive(n);
    setRun((r) => r + 1);
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, n: number) => {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (n + step + TABS.length) % TABS.length;
    choose(next);
    tabs.current[next]?.focus();
  };

  const Scene = TABS[active].scene;

  return (
    <div ref={root} className={styles.grid} data-paused={!live || undefined} style={{ "--dur": `${DURATION}ms` } as CSSProperties}>
      <div className={styles.list} role="tablist" aria-orientation="vertical" aria-label="What GRWU does">
        {TABS.map(({ icon: Icon, title, text }, n) => {
          const on = n === active;
          return (
            <button
              key={title}
              ref={(el) => {
                tabs.current[n] = el;
              }}
              type="button"
              role="tab"
              id={`feature-tab-${n}`}
              aria-selected={on}
              aria-controls="feature-panel"
              tabIndex={on ? 0 : -1}
              className={styles.row}
              data-active={on || undefined}
              onClick={() => choose(n)}
              onKeyDown={(e) => onKey(e, n)}
            >
              <span className={styles.rowHead}>
                <Icon size={20} aria-hidden="true" />
                <span className={styles.rowTitle}>{title}</span>
              </span>
              <span className={styles.rowText}>{text}</span>
              {on && <i key={run} className={styles.progress} aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <div className={styles.panel} role="tabpanel" id="feature-panel" aria-labelledby={`feature-tab-${active}`}>
        <div className={styles.scene} key={`${active}-${run}`}>
          <Scene />
        </div>
      </div>
    </div>
  );
}
