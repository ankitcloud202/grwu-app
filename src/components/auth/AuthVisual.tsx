"use client";

import { useEffect, useState } from "react";
import { HeroArt } from "@/components/home/HeroArt";
import { LiquidGlass } from "@/components/brand/LiquidGlass";
import { ParrotPeek } from "@/components/brand/ParrotPeek";
import styles from "./AuthVisual.module.css";

type Line = { who: "persona" | "you"; name: string; text: string };

// A short example rehearsal that loops on the panel. Example content only.
const script: Line[] = [
  { who: "persona", name: "CFO", text: "What is the payback period on this?" },
  { who: "you", name: "You", text: "Fourteen months, based on the pilot numbers on slide six." },
  { who: "persona", name: "CFO", text: "And if adoption is half of that?" },
  { who: "you", name: "You", text: "Then it is twenty-two months. Still inside the budget cycle." },
];

const LINE_MS = 4600;

/**
 * Motion piece for the auth pages: the GRWU mark becomes a live voice waveform
 * over the signature gradient, with an example transcript that loops below it.
 */
export function AuthVisual() {
  const [index, setIndex] = useState(0);
  const [seconds, setSeconds] = useState(42);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lines = window.setInterval(() => setIndex((i) => (i + 1) % script.length), LINE_MS);
    const clock = window.setInterval(() => setSeconds((s) => (s >= 599 ? 0 : s + 1)), 1000);
    return () => {
      window.clearInterval(lines);
      window.clearInterval(clock);
    };
  }, []);

  const line = script[index];
  const time = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className={styles.visual}>
      <HeroArt className={styles.art} />
      <div className={styles.ribs} aria-hidden="true" />
      <div className={styles.scrim} aria-hidden="true" />

      <div className={styles.stage}>
        <div className={`${styles.mark} ${line.who === "you" ? styles.markYou : ""}`} aria-hidden="true">
          <span className={styles.ring} />
          <span className={`${styles.ring} ${styles.ringLate}`} />
          <i className={styles.b1} />
          <i className={styles.b2} />
          <i className={styles.b3} />
          <i className={styles.b4} />
        </div>

        <div className={styles.cardWrap}>
          {/* Before the card in the DOM, so the card paints over it: the parrot peeks over its top edge. */}
          <ParrotPeek className={styles.peek} />
          <div className={styles.card}>
            <LiquidGlass />
            <div className={styles.cardHead}>
              <span className={styles.liveTag}>
                <span className={styles.liveDot} />
                Live rehearsal
              </span>
              <span className={styles.timer}>{time}</span>
            </div>
            <p key={index} className={styles.line} aria-live="off">
              <span className={line.who === "persona" ? styles.whoPersona : styles.whoYou}>{line.name}</span>
              {line.text}
            </p>
          </div>
        </div>
      </div>

      <div className={styles.caption}>
        <span className={styles.captionBrand}>GRWU</span>
        <span className={styles.sep} />
        <span>Rehearse the room before you walk into it.</span>
      </div>
    </div>
  );
}
