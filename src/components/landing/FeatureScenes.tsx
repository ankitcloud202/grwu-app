"use client";

import type { ComponentType, CSSProperties, ReactNode } from "react";
import Image from "next/image";
import {
  ChatCircleText,
  Check,
  ClipboardText,
  Eye,
  FilePdf,
  Gauge,
  LockSimple,
  Microphone,
  UsersThree,
} from "@phosphor-icons/react";
import { Stage } from "@/components/stageshow/stage";
import type { Act } from "@/components/stageshow/act";
import { Count } from "@/components/stageshow/motion/Count";
import { LogoMark } from "@/components/brand/Logo";
import { GoogleMeetMark } from "@/components/home/PlatformMarks";
import styles from "./FeatureScenes.module.css";

/*
  Four scenes for the product section (FeatureTabs.tsx), one per row. Each is two cards on
  the dot grid, what you bring on the left and what GRWU makes of it on the right, joined by a
  line that draws itself once the left side is ready. Every scene plays once when its row is
  chosen and ends on the frame that tells the story, which is also its reduced-motion poster.

    Deck       the PDF uploads, its slides appear, and the panel's questions arrive from them.
    Audience   the brief's audience chips pop in, the people take their seats, the CFO speaks.
    Feedback   the run ends, the score climbs, the meters fill, the top fix lands.
    Private    you switch on what to share; the owner's view updates, the transcript stays hidden.
*/

const SIZE = { width: 600, height: 420 };
const COMPACT = { below: 480, width: 340, height: 400 };
const v = (n: number) => ({ "--v": n }) as CSSProperties;

type IconType = ComponentType<{ size?: number; weight?: "regular" | "bold" | "fill"; "aria-hidden"?: boolean | "true" }>;

function Card({ icon: Icon, title, meta, side, children }: { icon: IconType; title: string; meta?: ReactNode; side: "a" | "b"; children: ReactNode }) {
  return (
    <div className={`${styles.card} ${side === "a" ? styles.a : styles.b}`}>
      <header className={styles.cardHead}>
        <Icon size={14} aria-hidden="true" />
        <b>{title}</b>
        {meta !== undefined && <span className={styles.meta}>{meta}</span>}
      </header>
      <div className={styles.cardBody}>{children}</div>
    </div>
  );
}

function Frame({ tile, linked, children }: { tile: ReactNode; linked: boolean; children: ReactNode }) {
  return (
    <div className={styles.scene}>
      <span className={`${styles.tile} ${styles.t1}`} aria-hidden="true">{tile}</span>
      <span className={`${styles.tile} ${styles.t2}`} aria-hidden="true">
        <LogoMark size={26} variant="onLight" animated={false} />
      </span>
      <span className={styles.link} data-on={linked || undefined} aria-hidden="true"><i /></span>
      {children}
    </div>
  );
}

const Bar = ({ w }: { w: number }) => <i className={styles.bar} style={{ width: `${w}%` }} aria-hidden="true" />;

/* ---------- 1. Deck ---------- */

const QUESTIONS = [
  { q: "Why is churn up in Q3?", slide: "Slide 6" },
  { q: "What if adoption is half of plan?", slide: "Slide 9" },
  { q: "Who owns the hiring number?", slide: "Slide 12" },
];
type Deck = { upload: number; parsed: number; linked: boolean; asked: number };
const DECK_START: Deck = { upload: 0, parsed: 0, linked: false, asked: 0 };
const DECK_DONE: Deck = { upload: 1, parsed: 6, linked: true, asked: 3 };

const deckScript = async (a: Act<Deck>) => {
  await a.wait(500);
  a.put({ upload: 1 });
  await a.wait(1200);
  for (let n = 1; n <= 6; n++) {
    a.put({ parsed: n });
    await a.wait(90);
  }
  await a.wait(400);
  a.put({ linked: true });
  await a.wait(700);
  for (let n = 1; n <= QUESTIONS.length; n++) {
    a.put({ asked: n });
    await a.wait(700);
  }
};

export function DeckScene() {
  return (
    <Stage<Deck> {...SIZE} compact={COMPACT} fill initial={DECK_START} poster={DECK_DONE} play="once" script={deckScript} className={styles.stage}>
      {(s) => (
        <Frame tile={<FilePdf size={26} aria-hidden="true" />} linked={s.linked}>
          <Card icon={FilePdf} title="Deck" meta={s.parsed === 6 ? "14 slides" : undefined} side="a">
            <div className={styles.file}>
              <span>Q3-board-review.pdf</span>
              <span className={styles.track}><i style={v(s.upload)} /></span>
              <span className={styles.tick} data-on={s.upload === 1 || undefined}><Check size={12} weight="bold" aria-hidden="true" /></span>
            </div>
            <div className={styles.slides}>
              {Array.from({ length: 6 }, (_, i) => (
                <span className={styles.slide} data-on={s.parsed > i || undefined} key={i}>
                  <Bar w={64} /><Bar w={44} />
                </span>
              ))}
            </div>
          </Card>
          <Card icon={ChatCircleText} title="Questions" meta={`${s.asked} of 3`} side="b">
            {QUESTIONS.map((q, i) => (
              <div className={styles.q} data-on={s.asked > i || undefined} key={q.q}>
                <span>{q.q}</span>
                <span className={styles.tag}>{q.slide}</span>
              </div>
            ))}
            <div className={styles.ghost}><Bar w={70} /><Bar w={28} /></div>
          </Card>
        </Frame>
      )}
    </Stage>
  );
}

/* ---------- 2. Audience ---------- */

const CHIPS = ["CFO", "Chair", "Investor"];
const SEATS = [
  { name: "Dana", role: "CFO", photo: "/avatars/dana.jpg" },
  { name: "Priya", role: "Chair", photo: "/avatars/priya.jpg" },
  { name: "Tom", role: "Investor", photo: "/avatars/tom.jpg" },
];
type Aud = { chips: number; linked: boolean; seats: number; speaking: boolean };
const AUD_START: Aud = { chips: 0, linked: false, seats: 0, speaking: false };
const AUD_DONE: Aud = { chips: 3, linked: true, seats: 3, speaking: true };

const audienceScript = async (a: Act<Aud>) => {
  await a.wait(500);
  for (let n = 1; n <= CHIPS.length; n++) {
    a.put({ chips: n });
    await a.wait(240);
  }
  await a.wait(500);
  a.put({ linked: true });
  await a.wait(700);
  for (let n = 1; n <= SEATS.length; n++) {
    a.put({ seats: n });
    await a.wait(380);
  }
  await a.wait(800);
  a.put({ speaking: true });
};

export function AudienceScene() {
  return (
    <Stage<Aud> {...SIZE} compact={COMPACT} fill initial={AUD_START} poster={AUD_DONE} play="once" script={audienceScript} className={styles.stage}>
      {(s) => (
        <Frame tile={<GoogleMeetMark className={styles.meet} />} linked={s.linked}>
          <Card icon={ClipboardText} title="Brief" side="a">
            <span className={styles.label}>Meeting</span>
            <span className={styles.value}>Q3 board review</span>
            <span className={styles.label}>Audience</span>
            <div className={styles.chips}>
              {CHIPS.map((c, i) => (
                <span className={styles.chip} data-on={s.chips > i || undefined} key={c}>{c}</span>
              ))}
            </div>
            <span className={styles.label}>Must land</span>
            <div className={styles.ghost}><Bar w={78} /><Bar w={52} /></div>
          </Card>
          <Card icon={UsersThree} title="In the room" meta={s.seats} side="b">
            {SEATS.map((p, i) => {
              const talking = s.speaking && i === 0;
              return (
                <div className={styles.seat} data-on={s.seats > i || undefined} key={p.name}>
                  <span className={styles.avatar}><Image src={p.photo} alt="" fill sizes="28px" /></span>
                  <span className={styles.who}><b>{p.name}</b><span>{p.role}</span></span>
                  <span className={styles.pill} data-live={talking || undefined}>
                    {talking ? (
                      <>
                        <span className={styles.bars} aria-hidden="true"><i /><i /><i /><i /></span>
                        Speaking
                      </>
                    ) : (
                      "Ready"
                    )}
                  </span>
                </div>
              );
            })}
          </Card>
        </Frame>
      )}
    </Stage>
  );
}

/* ---------- 3. Feedback ---------- */

const METERS = [
  { label: "Message coverage", value: 90, low: false },
  { label: "Hard questions", value: 74, low: true },
  { label: "Timing", value: 88, low: false },
];
const LINES = [
  { photo: "/avatars/dana.jpg", w: [72, 40] },
  { photo: null, w: [84, 58] },
  { photo: "/avatars/tom.jpg", w: [56, 0] },
];
type Fb = { lines: number; ended: boolean; linked: boolean; score: number; filled: number; fix: boolean };
const FB_START: Fb = { lines: 0, ended: false, linked: false, score: 64, filled: 0, fix: false };
const FB_DONE: Fb = { lines: 3, ended: true, linked: true, score: 82, filled: 3, fix: true };

const feedbackScript = async (a: Act<Fb>) => {
  await a.wait(400);
  for (let n = 1; n <= LINES.length; n++) {
    a.put({ lines: n });
    await a.wait(320);
  }
  await a.wait(500);
  a.put({ ended: true });
  await a.wait(400);
  a.put({ linked: true });
  await a.wait(600);
  a.put({ score: 82 });
  for (let n = 1; n <= METERS.length; n++) {
    a.put({ filled: n });
    await a.wait(180);
  }
  await a.wait(900);
  a.put({ fix: true });
};

export function FeedbackScene() {
  return (
    <Stage<Fb> {...SIZE} compact={COMPACT} fill initial={FB_START} poster={FB_DONE} play="once" script={feedbackScript} className={styles.stage}>
      {(s) => (
        <Frame tile={<Microphone size={26} aria-hidden="true" />} linked={s.linked}>
          <Card icon={Microphone} title="Run 3" meta="11:40" side="a">
            {LINES.map((l, i) => (
              <div className={styles.utter} data-on={s.lines > i || undefined} key={i}>
                <span className={`${styles.avatar} ${l.photo ? "" : styles.you}`}>{l.photo ? <Image src={l.photo} alt="" fill sizes="24px" /> : "You"}</span>
                <span className={styles.ghost}><Bar w={l.w[0]} />{l.w[1] > 0 && <Bar w={l.w[1]} />}</span>
              </div>
            ))}
            <div className={styles.ended} data-on={s.ended || undefined}>
              <span className={styles.tick} data-on><Check size={12} weight="bold" aria-hidden="true" /></span>
              Rehearsal ended
            </div>
          </Card>
          <Card icon={Gauge} title="Readiness" side="b">
            <div className={styles.scoreRow}>
              <Count value={s.score} duration={1100} className={styles.scoreBig} />
              <span className={styles.scoreMeta}>
                <b>Ready</b>
                <span className={styles.delta} data-on={s.filled === 3 || undefined}>+18 since run 1</span>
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
            <div className={styles.fix} data-on={s.fix || undefined}>
              <span className={styles.label}>Top fix</span>
              <span>Answer the churn question with one number.</span>
            </div>
          </Card>
        </Frame>
      )}
    </Stage>
  );
}

/* ---------- 4. Private ---------- */

type Priv = { linked: boolean; score: boolean; fixes: boolean };
const PRIV_START: Priv = { linked: false, score: false, fixes: false };
const PRIV_DONE: Priv = { linked: true, score: true, fixes: true };

const privateScript = async (a: Act<Priv>) => {
  await a.wait(600);
  a.put({ linked: true });
  await a.wait(700);
  a.put({ score: true });
  await a.wait(1000);
  a.put({ fixes: true });
};

function Toggle({ on, label }: { on: boolean; label: string }) {
  return (
    <div className={styles.toggleRow}>
      <span>{label}</span>
      <span className={styles.toggle} data-on={on || undefined}><i /></span>
    </div>
  );
}

export function PrivateScene() {
  return (
    <Stage<Priv> {...SIZE} compact={COMPACT} fill initial={PRIV_START} poster={PRIV_DONE} play="once" script={privateScript} className={styles.stage}>
      {(s) => (
        <Frame tile={<LockSimple size={26} aria-hidden="true" />} linked={s.linked}>
          <Card icon={LockSimple} title="You share" meta="Run 3" side="a">
            <Toggle on={s.score} label="Readiness score" />
            <Toggle on={s.fixes} label="Top fixes" />
            <Toggle on={false} label="Transcript" />
          </Card>
          <Card icon={Eye} title="Team owner sees" side="b">
            <div className={styles.seen} data-on={s.score || undefined}>
              <span>Readiness</span>
              <b className={styles.mono}>82</b>
            </div>
            <div className={styles.seen} data-on={s.fixes || undefined}>
              <span>Top fixes</span>
              <b className={styles.mono}>3</b>
            </div>
            <div className={`${styles.seen} ${styles.hidden}`} data-on>
              <span>Transcript</span>
              <b><LockSimple size={12} aria-hidden="true" />Hidden</b>
            </div>
            <div className={styles.ghost}><Bar w={62} /><Bar w={38} /></div>
          </Card>
        </Frame>
      )}
    </Stage>
  );
}
