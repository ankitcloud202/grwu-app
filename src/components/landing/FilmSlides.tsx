import type { ReactNode } from "react";
import styles from "./Film.module.css";

/*
  Fourteen small slides that look like a real deck. Each is drawn twice from the same shapes: grey
  while it waits, in colour once the audience has read it. p is the page, h a heading, b body text,
  c the content that carries the colour, q its quieter partner.
*/
const { h, b, c, q } = { h: styles.h, b: styles.b, c: styles.c, q: styles.q };

const text = (x: number, y: number, widths: number[], gap = 10) =>
  widths.map((w, i) => <rect key={`${x}-${y}-${i}`} className={b} x={x} y={y + i * gap} width={w} height="4" rx="2" />);
const heading = (w: number) => <rect className={h} x="14" y="13" width={w} height="7" rx="1.5" />;

const LAYOUTS: Record<string, ReactNode> = {
  title: (
    <>
      <rect className={h} x="14" y="38" width="94" height="11" rx="2" />
      <rect className={h} x="14" y="54" width="62" height="11" rx="2" />
      {text(14, 78, [44])}
    </>
  ),
  agenda: (
    <>
      {heading(46)}
      {[34, 49, 64, 79].map((y, i) => (
        <g key={y}>
          <rect className={c} x="14" y={y} width="8" height="8" rx="4" />
          <rect className={b} x="30" y={y + 2} width={[84, 62, 96, 70][i]} height="4" rx="2" />
        </g>
      ))}
    </>
  ),
  line: (
    <>
      {heading(70)}
      <path className={styles.rule} d="M14 86H146M14 62H146M14 38H146" />
      <path className={styles.stroke} d="M14 40C34 38 40 50 58 50S86 66 104 68S128 78 146 79" />
    </>
  ),
  bars: (
    <>
      {heading(54)}
      {[24, 32, 29, 43, 52, 56].map((v, i) => (
        <rect key={i} className={i > 3 ? c : q} x={14 + i * 23} y={88 - v} width="16" height={v} />
      ))}
    </>
  ),
  picture: (
    <>
      <rect className={q} width="76" height="100" />
      <path className={c} d="M0 100V74L24 48L44 68L56 57L76 77V100Z" />
      <circle className={styles.sun} cx="54" cy="29" r="9" />
      <rect className={h} x="88" y="20" width="52" height="7" rx="1.5" />
      {text(88, 38, [58, 50, 56, 34])}
    </>
  ),
  table: (
    <>
      {heading(62)}
      <rect className={c} x="14" y="30" width="132" height="12" />
      {[48, 61, 74, 87].map((y, r) =>
        [18, 66, 94, 122].map((x, k) => (
          <rect key={`${y}-${x}`} className={k === 3 && r === 1 ? c : b} x={x} y={y} width={k ? 16 : [34, 26, 38, 30][r]} height="4" rx="2" />
        )),
      )}
    </>
  ),
  split: (
    <>
      {heading(58)}
      <rect className={q} x="14" y="30" width="62" height="56" />
      <rect className={c} x="84" y="30" width="62" height="56" />
      {[22, 92].map((x) => (
        <g key={x} className={x > 80 ? styles.over : undefined}>{text(x, 40, [38, 44, 28])}</g>
      ))}
    </>
  ),
  section: (
    <>
      <rect className={h} x="14" y="66" width="78" height="11" rx="2" />
      {text(14, 84, [36])}
    </>
  ),
  plan: (
    <>
      {heading(48)}
      <path className={styles.rule} d="M47 30V90M80 30V90M113 30V90M146 30V90" />
      <rect className={c} x="14" y="34" width="52" height="9" rx="4.5" />
      <rect className={q} x="42" y="49" width="58" height="9" rx="4.5" />
      <rect className={c} x="74" y="64" width="50" height="9" rx="4.5" />
      <rect className={q} x="104" y="79" width="42" height="9" rx="4.5" />
    </>
  ),
  share: (
    <>
      {heading(50)}
      <circle className={styles.donut} cx="44" cy="60" r="21" />
      <circle className={styles.slice} cx="44" cy="60" r="21" pathLength="100" />
      {text(84, 44, [56, 48, 60, 30], 11)}
    </>
  ),
};

const DECK = ["title", "agenda", "line", "bars", "picture", "table", "split", "section", "plan", "share", "picture", "bars", "table", "title"];
export const SLIDES = DECK.length;
const SKY = new Set(["title", "section"]);

function Art({ kind, read }: { kind: string; read?: boolean }) {
  return (
    <svg viewBox="0 0 160 100" className={read ? (SKY.has(kind) ? styles.readSky : styles.read) : styles.unread}>
      <rect className={styles.p} width="160" height="100" />
      {LAYOUTS[kind]}
    </svg>
  );
}

export function Slides() {
  return DECK.map((kind, i) => (
    <div key={i} className={styles.slide} data-f="slide">
      <Art kind={kind} />
      <div className={styles.wipe} data-f="wipe">
        <div data-f="unwipe">
          <Art kind={kind} read />
        </div>
      </div>
    </div>
  ));
}
