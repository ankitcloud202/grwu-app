import { Fragment, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { User } from "@phosphor-icons/react";
import { AREAS, areaX, CUTS_IN, GOOD, LINES, LONGEST, MEETING, MUST_LAND, profile, rim, ringPath, RUNS, SEATS, tracePath, YOU } from "./FilmData";
import { SLIDES, Slides } from "./FilmSlides";
import { useMeetingDay } from "./storyTime";
import styles from "./Film.module.css";
import theme from "./theme.module.css";

export { filmTimeline } from "./FilmTimeline";

/*
  The product, performed in four scenes. The markup is the finished state of every scene, so without
  JavaScript or with reduced motion it reads as four stacked blocks. When the motion can run, the
  scenes lie on top of each other and FilmTimeline.ts plays them. data-f marks what it moves.
*/
export function Film() {
  const when = `${useMeetingDay()} 10:00`;
  return (
    <div className={styles.film} data-film>
      <Scene
        first
        title="Tell it who will be there."
        lead="The meeting, the people, the messages that must land. Add your deck, and the audience reads every slide before you start."
        label={`A brief: ${MEETING} ${when}, with the CFO, the Chair and an Investor. Three messages must land: churn is falling, hiring holds to plan, fund it this quarter. All 14 slides are read.`}
      >
        <div className={styles.brief}>
          <div className={styles.row} data-f="row">
            <span className={styles.label}>Meeting</span>
            <Typed lines={[MEETING, when.padEnd(LONGEST, END)]} className={styles.meeting} />
          </div>
          <div className={styles.row} data-f="row">
            <span className={styles.label}>In the room</span>
            <div className={styles.chips} data-f="value">
              {SEATS.slice(0, YOU).map(({ name }) => (
                <span key={name} className={styles.slot}>
                  <i className={styles.empty} data-f="empty" />
                  <span className={styles.chip} data-f="chip">
                    <i data-f="chipback" />
                    <span>{name}</span>
                  </span>
                </span>
              ))}
            </div>
          </div>
          <div className={styles.row} data-f="row">
            <span className={styles.label}>Must land</span>
            <Typed lines={MUST_LAND} className={styles.must} />
          </div>
        </div>
        <div className={styles.deck} data-f="deck">
          <Slides />
          <div className={styles.count} data-f="count">
            <b data-f="counted">{SLIDES}</b>
            <span>slides read</span>
          </div>
        </div>
      </Scene>

      <Scene
        title="Say it. They answer back."
        lead="Each chair has a voice, a goal and a temper. They listen, they interrupt, and they ask the follow-up you hoped they would miss."
      >
        <div className={styles.room} data-f="room">
          <div className={styles.table} data-f="table" />
          <svg className={styles.rim} aria-hidden="true">
            <path className={styles.edge} data-f="edge" />
            {["asks", "answers", "answers", "cuts"].map((tone, i) => (
              <g key={i} data-f="pulse" className={styles[tone]}>
                <path pathLength="1" />
                <path pathLength="1" />
                <path pathLength="1" />
              </g>
            ))}
          </svg>
          <div className={styles.captions} data-f="captions">
            {LINES.map((seat) => (
              <p key={seat} className={tone(seat)} data-f="line">
                <small data-f="who">{SEATS[seat].name}</small>{" "}
                {SEATS[seat].says.split(" ").map((word, i) => (
                  <Fragment key={i}>
                    <span data-f="word">{word}</span>{" "}
                  </Fragment>
                ))}
              </p>
            ))}
          </div>
          {/* What one person says, when you point at them. The buttons are named by role and described by the line. */}
          <div className={styles.says} aria-hidden="true">
            {SEATS.map(({ name, says }, i) => (
              <p key={name} className={tone(i)} data-f="says">
                <small>{name}</small>
                <span id={`film-says-${i}`}>{says}</span>
              </p>
            ))}
          </div>
          {SEATS.map(({ name, u }, i) => {
            const { x, y } = rim(u);
            return (
              <div key={name} className={styles.seat} style={{ left: `${(x * 100).toFixed(2)}%`, top: `${(y * 100).toFixed(2)}%` }} data-f="seat">
                <svg viewBox="-170 -170 340 340" data-f="ring" className={i === CUTS_IN ? styles.cuts : undefined} aria-hidden="true">
                  <circle r="122" />
                  <path d={SILENT} />
                  <path className={styles.live} d={SILENT} />
                </svg>
                <Face seat={i} eager />
                <span className={styles.name} data-f="name" aria-hidden="true">{name}</span>
                <button type="button" className={styles.touch} data-f="touch" aria-label={name} aria-describedby={`film-says-${i}`} />
              </div>
            );
          })}
        </div>
        <ul className={styles.people}>
          {SEATS.map(({ name, says }, i) => (
            <li key={name} className={tone(i)}>
              <Face seat={i} />
              <p>
                <small>{name}</small> <span>{says}</span>
              </p>
            </li>
          ))}
        </ul>
      </Scene>

      <Scene
        title="See exactly where it slipped."
        lead="The score is for this meeting, against your own brief. Three things cost you the most. Those are the only three it gives you."
        label="A readiness score of 64. Message coverage 67: no ask yet. Answers 52: churn, four numbers. Delivery 78. Timing 64: hiring plan, too fast."
      >
        <div className={styles.result}>
          <Top score={64} note="Getting there. Strong on the story, slow on the money." />
          <div className={styles.chart}>
            <span className={styles.label} data-f="axislabel">Breakdown</span>
            <div className={styles.plot} data-f="plot">
              <Trace run={0} name="trace" />
              <i className={styles.head} data-f="head" />
              {AREAS.map(({ name, fix }, k) => (
                <i key={name} className={`${styles.post} ${fix ? styles.low : ""}`} style={place(0, k)} data-f="post" />
              ))}
              {AREAS.map(({ name, fix }, k) => (
                <div key={name} className={`${styles.area} ${fix ? styles.low : ""}`} style={place(0, k)} data-f="area">
                  <i className={styles.dot} data-f="dot" />
                  <b data-f="value">{RUNS[0].areas[k]}</b>
                </div>
              ))}
            </div>
            <i className={styles.axis} data-f="axis" />
            <div className={styles.names} data-f="names">
              {AREAS.map(({ name, fix }, k) => (
                <div key={name} style={{ left: place(0, k).left }}>
                  <span>{name}</span>
                  <em data-f="fix">{fix}</em>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Scene>

      <Scene
        title="Then go again."
        lead="Fix one thing, run it again, and watch the number move while it still costs nothing to get it wrong."
        label="Three runs of the same meeting: 64 on the first run, 75 with the ask up front, 82 with churn in one number too."
      >
        <div className={styles.result}>
          <Top score={82} note="Same meeting, same people, third time of asking." />
          <div className={styles.runs} data-f="runs">
            {RUNS.map(({ score, change, areas }, run) => (
              <div key={score} className={styles.run} style={{ height: `${((score / 82) * 100).toFixed(2)}%` }}>
                <div className={styles.runIn} data-f="run">
                  <b>{score}</b>
                  <div className={styles.mini} data-f="mini">
                    <Trace run={run} name="minitrace" />
                    {areas.map((area, k) => area < GOOD && <i key={k} className={styles.dot} style={place(run, k)} data-dot={k} data-f="minidot" />)}
                  </div>
                  <span>{change}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Scene>
    </div>
  );
}

function Scene({ title, lead, label, first, children }: { title: string; lead: string; label?: string; first?: boolean; children: ReactNode }) {
  return (
    <section className={styles.scene}>
      <div className={styles.words} data-f="words">
        <h2 className={theme.h2}>
          {title.split(" ").map((word, i) => (
            <Fragment key={i}>
              <span data-f="hword">{word}</span>{" "}
            </Fragment>
          ))}
        </h2>
        <div>
          {/* Every scene keeps the space for the marks; the first scene's marks serve all four. */}
          <div className={styles.marks} data-f={first && "marks"} aria-hidden="true">
            {first &&
              [0, 1, 2, 3].map((i) => (
                <i key={i}>
                  <i data-f="mark" />
                </i>
              ))}
          </div>
          <p className={theme.lead} data-f="lead">{lead}</p>
        </div>
      </div>
      {/* The room is the only drawing with something to read and to press inside: it is not one picture. */}
      <div className={styles.stage} role={label ? "img" : undefined} aria-label={label} data-f="stage">
        <div className={styles.inner}>{children}</div>
      </div>
    </section>
  );
}

const SILENT = ringPath(() => 0);
const tone = (seat: number) => (seat === CUTS_IN ? styles.cuts : seat === YOU ? styles.answers : styles.asks);

/* The photo has no alt text: the role is always written beside it. */
function Face({ seat, eager }: { seat: number; eager?: boolean }) {
  const { face } = SEATS[seat];
  return (
    <span className={styles.face} data-f={eager && "face"}>
      {face ? <Image src={face} alt="" width={320} height={320} sizes="12rem" loading={eager ? "eager" : "lazy"} /> : <User aria-hidden="true" />}
    </span>
  );
}

/*
  One span for each character: typing shows them in turn, so a line never moves while it is written. The
  day is only known in the browser, after the timeline has taken the spans: the line always has as many as
  the longest day, the spare ones empty, so they are never exchanged.
*/
const END = "\0";
function Typed({ lines, className }: { lines: string[]; className: string }) {
  return (
    <div className={`${styles.field} ${className}`} data-f="value">
      {lines.map((line, n) => (
        <span key={n} className={styles.typed}>
          {[...line].map((char, i) => (
            <span key={i} data-f="char">{char === END ? "" : char}</span>
          ))}
        </span>
      ))}
      <i className={styles.caret} data-f="caret" />
      <i className={styles.under} data-f="under" />
    </div>
  );
}

function Top({ score, note }: { score: number; note: string }) {
  return (
    <div className={styles.top}>
      <div className={styles.score} data-f="score">
        {[Math.floor(score / 10), score % 10].map((digit, place) => (
          <span key={place} className={styles.digit}>
            <span style={{ "--digit": digit } as CSSProperties} data-f="strip">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, i) => (
                <span key={i}>{n}</span>
              ))}
            </span>
          </span>
        ))}
      </div>
      <p data-f="note">{note}</p>
    </div>
  );
}

function Trace({ run, name }: { run: number; name: string }) {
  return (
    <svg className={styles.trace} viewBox="0 0 1000 400" preserveAspectRatio="none" data-f={name}>
      <path d={tracePath(run, 1000, 400)} pathLength="1" />
    </svg>
  );
}

/* Area k of a run, as a place in its drawing. */
const place = (run: number, k: number) => ({ left: `${(areaX(k) * 100).toFixed(2)}%`, top: `${((1 - profile(run, areaX(k))) * 100).toFixed(2)}%` });
