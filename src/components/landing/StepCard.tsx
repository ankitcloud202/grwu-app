"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { BriefScene, ReadyScene, RehearseScene } from "./StepScenes";
import styles from "./landing.module.css";

/*
  One "how it works" card: the photo with the paper panel and its scene on top, the text below.
  The scene plays once when the card scrolls into view; pointing at the card plays it again from
  the start (the Stage is remounted, so its state and script begin afresh).
*/
const SCENES = { brief: BriefScene, rehearse: RehearseScene, ready: ReadyScene } as const;

type StepCardProps = {
  index: number;
  scene: keyof typeof SCENES;
  photo: string;
  title: string;
  children: ReactNode;
};

export function StepCard({ index, scene, photo, title, children }: StepCardProps) {
  const [run, setRun] = useState(0);
  const Scene = SCENES[scene];
  return (
    <li className={styles.step} style={{ "--i": index } as CSSProperties} onPointerEnter={() => setRun((r) => r + 1)}>
      <div className={styles.stepArt} aria-hidden="true">
        <Image className={styles.stepPhoto} src={photo} alt="" fill sizes="(min-width: 961px) 400px, 100vw" />
        <div className={styles.stepPaper}>
          <i className={`${styles.corner} ${styles.cornerTl}`} />
          <i className={`${styles.corner} ${styles.cornerTr}`} />
          <i className={`${styles.corner} ${styles.cornerBl}`} />
          <i className={`${styles.corner} ${styles.cornerBr}`} />
          <Scene key={run} />
        </div>
      </div>
      <div className={styles.stepBody}>
        <h3 className={styles.stepTitle}>{title}</h3>
        <p className={styles.muted}>{children}</p>
      </div>
    </li>
  );
}
