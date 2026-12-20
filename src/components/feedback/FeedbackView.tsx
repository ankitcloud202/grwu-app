"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, Microphone, ShareNetwork, X } from "@phosphor-icons/react";
import { backend, rows } from "@/lib/backend";
import { api, FEEDBACK_COLS, parseResult, SESSION_COLS, type Feedback, type FeedbackResult, type Session } from "@/lib/data";
import styles from "@/components/app/app.module.css";
import local from "./feedback.module.css";


const POLL_MS = 4000;
/* After this many failed reads in a row, say so instead of waiting in silence. */
const MAX_FAILED_READS = 3;

export function FeedbackView() {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<Session | null>(null);
  const [fb, setFb] = useState<Feedback | null>(null);
  const [error, setError] = useState<string>();
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string>();

  const load = useCallback(async () => {
    const db = backend();
    const s = rows<Session | null>(await db.from("sessions").select(SESSION_COLS).eq("id", id).maybeSingle());
    if (!s) {
      setError("Session not found.");
      return true;
    }
    setSession(s);
    const f = rows<Feedback | null>(await db.from("feedback").select(FEEDBACK_COLS).eq("session_id", id).maybeSingle());
    if (f) setFb(f);
    // Still LIVE: the scoring has not started (the live page may have closed early). Start it;
    // the call is safe to repeat. While ANALYZING the same call only checks for a run that
    // will never finish, and closes it. A failure here is not shown: the next poll tries again.
    if (!f && s.status !== "DONE" && s.status !== "FAILED") {
      await api(`/api/sessions/${id}/finish`, { method: "POST" }).catch(() => undefined);
    }
    return !!f || s.status === "FAILED";
  }, [id]);

  // Feedback arrives about a minute after the session; poll until it is there.
  useEffect(() => {
    let stop = false;
    let timer: number | undefined;
    let failed = 0;
    const tick = async () => {
      let done = false;
      try {
        done = await load();
        failed = 0;
      } catch {
        // One failed read is normal on a weak connection: keep trying, then tell the person.
        failed += 1;
        if (failed >= MAX_FAILED_READS && !stop) {
          setError("We cannot load this result. Check your connection, then refresh the page.");
          return;
        }
      }
      if (!done && !stop) timer = window.setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [load]);

  async function toggleShare() {
    if (!fb) return;
    setSharing(true);
    setShareError(undefined);
    try {
      // RLS allows the owner of this row to change shared_with_owner and nothing else.
      const data = rows<Feedback | null>(
        await backend()
          .from("feedback")
          .update({ shared_with_owner: !fb.sharedWithOwner })
          .eq("id", fb.id)
          .select(FEEDBACK_COLS)
          .maybeSingle(),
      );
      if (!data) throw new Error("no row");
      setFb(data);
    } catch {
      setShareError("We could not change sharing. Try again.");
    } finally {
      setSharing(false);
    }
  }

  if (error) return <p className={styles.error}>{error}</p>;
  if (!session) return <p className={styles.muted}>Loading…</p>;

  const back = (
    <Link className={styles.ghostBtn} href={`/rehearsals/${session.rehearsalId}`} style={{ paddingLeft: 0 }}>
      <ArrowLeft size={16} aria-hidden="true" />
      Back to rehearsal
    </Link>
  );

  if (session.status === "FAILED") {
    return (
      <div className={styles.stack}>
        {back}
        <div className={styles.empty}>
          <b>We could not score this run.</b>
          <span className={styles.muted}>This can happen when the rehearsal was very short. Run it again.</span>
          <Link className={styles.primaryBtn} href={`/rehearsals/${session.rehearsalId}/live`}>Run again</Link>
        </div>
      </div>
    );
  }

  if (!fb) {
    return (
      <div className={styles.stack}>
        {back}
        <div className={local.waiting}>
          <div className={local.bars} aria-hidden="true"><i /><i /><i /><i /></div>
          <h1 className={styles.title}>Scoring your <em>rehearsal</em>…</h1>
          <p className={styles.lead}>Claude is reading your transcript. This takes about a minute.</p>
        </div>
      </div>
    );
  }

  const r = parseResult(fb.result) as FeedbackResult;
  const good = r.readiness >= 75;

  return (
    <div className={styles.stack}>
      {back}

      <div className={local.hero}>
        <div className={`${local.ring} ${good ? local.ringGood : local.ringLow}`} style={{ ["--p" as string]: r.readiness }}>
          <span className={local.ringValue}>{r.readiness}</span>
          <span className={local.ringLabel}>Ready</span>
        </div>
        <div className={local.heroText}>
          <h1 className={styles.title}>{good ? <>You are <em>close</em>.</> : <>Getting <em>there</em>.</>}</h1>
          <p className={styles.lead}>{r.summary}</p>
          <div className={styles.row} style={{ marginTop: 18 }}>
            <Link className={styles.primaryBtn} href={`/rehearsals/${session.rehearsalId}/live`}>
              <Microphone size={16} weight="fill" aria-hidden="true" />
              Run it again
            </Link>
            <button type="button" className={styles.secondaryBtn} onClick={toggleShare} disabled={sharing} aria-pressed={!!fb.sharedWithOwner}>
              <ShareNetwork size={16} aria-hidden="true" />
              {fb.sharedWithOwner ? "Shared with owner" : "Share with owner"}
            </button>
          </div>
          {shareError && (
            <p className={styles.error} role="alert" style={{ marginTop: 12 }}>
              {shareError}
            </p>
          )}
        </div>
      </div>

      <section className={styles.card} aria-labelledby="fixes-title">
        <h2 id="fixes-title" className={styles.h2}>Top 3 fixes</h2>
        <ol className={local.fixes}>
          {r.fixes?.map((f, i) => (
            <li key={f.title}>
              <span className={`${local.fixNum} ${i === 0 ? local.fixFirst : ""}`}>{i + 1}</span>
              <span>
                <b>{f.title}</b>
                <span className={styles.muted}> {f.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className={styles.grid2}>
        <section className={styles.card} aria-labelledby="scores-title">
          <h2 id="scores-title" className={styles.h2}>Breakdown</h2>
          <ul className={local.bars2}>
            {[
              ["Message coverage", r.coverage?.length ? Math.round((r.coverage.filter((c) => c.landed).length / r.coverage.length) * 100) : 0],
              ["Answers", r.answers?.length ? Math.round(r.answers.reduce((n, a) => n + a.score, 0) / r.answers.length) : 0],
              ["Delivery", r.deliveryScore],
              ["Timing", r.timingScore],
            ].map(([label, v]) => (
              <li key={label as string}>
                <span>{label}</span>
                <span className={local.track}><span className={local.fill} style={{ width: `${v}%` }} /></span>
                <span className={styles.mono}>{v}</span>
              </li>
            ))}
          </ul>
          <dl className={local.metrics}>
            <div><dt>Pace</dt><dd className={styles.mono}>{r.metrics?.wordsPerMinute} wpm</dd></div>
            <div><dt>Fillers</dt><dd className={styles.mono}>{r.metrics?.fillersPerMinute} / min</dd></div>
            <div><dt>You talked</dt><dd className={styles.mono}>{r.metrics?.talkShare}%</dd></div>
            <div><dt>Longest answer</dt><dd className={styles.mono}>{r.metrics?.longestTurnSec}s</dd></div>
          </dl>
        </section>

        <section className={styles.card} aria-labelledby="cov-title">
          <h2 id="cov-title" className={styles.h2}>Key messages</h2>
          <ul className={local.coverage}>
            {r.coverage?.map((c) => (
              <li key={c.message}>
                <span className={`${local.mark} ${c.landed ? local.markOk : local.markNo}`}>
                  {c.landed ? <Check size={12} weight="bold" aria-label="Landed" /> : <X size={12} weight="bold" aria-label="Missed" />}
                </span>
                <span>
                  <b>{c.message}</b>
                  <span className={`${styles.small} ${styles.muted}`} style={{ display: "block" }}>{c.note}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className={`${styles.card} ${styles.cardMist}`} aria-labelledby="better-title">
        <h2 id="better-title" className={styles.h2}>A better answer</h2>
        <p className={styles.muted} style={{ marginTop: 0 }}>{r.betterAnswer?.question}</p>
        <blockquote className={local.better}>{r.betterAnswer?.answer}</blockquote>
      </section>

      <section className={styles.card} aria-labelledby="answers-title">
        <h2 id="answers-title" className={styles.h2}>Hard questions</h2>
        <ul className={styles.list}>
          {r.answers?.map((a) => (
            <li key={a.question} style={{ alignItems: "flex-start" }}>
              <span className={styles.itemMain}>
                <b>{a.question}</b>
                <span className={`${styles.small} ${styles.muted}`}>{a.note}</span>
              </span>
              <span className={`${styles.pill} ${a.score >= 75 ? styles.pillSky : styles.pillPink}`}>{a.score}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
