"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowsClockwise, CaretRight, Check, Microphone, UsersThree } from "@phosphor-icons/react";
import { backend, rows } from "@/lib/backend";
import {
  api,
  FEEDBACK_COLS,
  parsePlan,
  REHEARSAL_COLS,
  SESSION_COLS,
  sleep,
  TYPE_LABEL,
  type Feedback,
  type Plan,
  type Rehearsal,
  type Session,
} from "@/lib/data";
import styles from "@/components/app/app.module.css";
import local from "./rehearsal.module.css";


const fmt = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/* "Price protection" reads "price protection" mid-sentence; acronyms such as "ROI" stay. */
const lowerFirst = (text: string) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

export function RehearsalDetail() {
  const { id } = useParams<{ id: string }>();
  const [r, setR] = useState<Rehearsal | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [error, setError] = useState<string>();
  const [replanning, setReplanning] = useState(false);
  const [sharing, setSharing] = useState(false);

  // Reads go straight to the Data API: row level security returns only this user's rows.
  const load = useCallback(async () => {
    const db = backend();
    const data = rows<Rehearsal | null>(await db.from("rehearsals").select(REHEARSAL_COLS).eq("id", id).maybeSingle());
    if (!data) {
      setError("Rehearsal not found.");
      return null;
    }
    setR(data);
    setPlan(parsePlan(data.plan));
    const s = rows<Session[]>(
      await db.from("sessions").select(SESSION_COLS).eq("rehearsal_id", id).order("started_at", { ascending: false }),
    );
    setSessions(s);
    const fb = rows<Pick<Feedback, "sessionId" | "readiness">[]>(
      await db.from("feedback").select(FEEDBACK_COLS).eq("rehearsal_id", id),
    );
    const map: Record<string, number> = {};
    fb.forEach((f) => (map[f.sessionId] = f.readiness));
    setScores(map);
    return data;
  }, [id]);

  // While Claude makes the plan, check again every few seconds.
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      const data = await load().catch(() => {
        setError("Could not load the rehearsal.");
        return null;
      });
      if (!stop && data?.planStatus === "PLANNING") {
        await sleep(3000);
        if (!stop) void tick();
      }
    };
    void tick();
    return () => {
      stop = true;
    };
  }, [load, replanning]);

  async function replan() {
    setReplanning(true);
    setError(undefined);
    try {
      await api(`/api/rehearsals/${id}/plan`, { method: "POST" }).catch((err: Error) => {
        if (!/longer than usual/.test(err.message)) throw err;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not make the plan.");
    } finally {
      setReplanning(false);
    }
  }

  // Shares this brief with the team, or stops sharing it. Runs and scores are never shared here.
  async function toggleShare() {
    if (!r) return;
    setSharing(true);
    setError(undefined);
    try {
      const res = await api<{ shared: boolean }>(`/api/rehearsals/${id}/share`, { method: "PATCH", body: { shared: !r.sharedWithTeam } });
      setR({ ...r, sharedWithTeam: res.shared });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change sharing.");
    } finally {
      setSharing(false);
    }
  }

  if (error && !r) return <p className={styles.error}>{error}</p>;
  if (!r) return <p className={styles.muted}>Loading…</p>;

  const ready = r.planStatus === "READY" && plan;

  // The person's runs. With runs, the card sits at the top, so they see them at once when they
  // come back; before the first run it stays at the end, after the plan.
  const runs = (
    <section className={styles.card} aria-labelledby="runs-title">
      <h2 id="runs-title" className={styles.h2}>Your runs</h2>
      {sessions.length === 0 ? (
        <p className={styles.muted} style={{ margin: 0 }}>No runs yet. Start your first rehearsal.</p>
      ) : (
        <ul className={styles.list}>
          {sessions.map((s, i) => (
            <li key={s.id} className={styles.linkItem}>
              {/* The whole row opens the run, not only the score. */}
              <Link className={styles.rowLink} href={`/sessions/${s.id}`}>
                <span className={styles.itemMain}>
                  <b>Run {sessions.length - i}</b>
                  <span className={`${styles.small} ${styles.muted}`}>{fmt(s.startedAt)}</span>
                </span>
                <span className={styles.row}>
                  {s.status === "DONE" ? (
                    <span className={`${styles.pill} ${(scores[s.id] ?? 0) >= 75 ? styles.pillSky : styles.pillPink}`}>
                      Ready {scores[s.id] ?? "–"}
                    </span>
                  ) : (
                    <span className={styles.pill}>
                      {s.status === "ANALYZING" ? "Scoring…" : s.status === "LIVE" ? "Live" : "Failed"}
                    </span>
                  )}
                  <CaretRight size={16} aria-hidden="true" className={styles.rowCaret} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <>
      <Link className={styles.backLink} href="/dashboard">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to dashboard
      </Link>
      <div className={styles.head}>
        <div>
          <span className={styles.pill}>{TYPE_LABEL[r.type] ?? r.type}</span>
          <h1 className={styles.title} style={{ marginTop: 12 }}>{r.title}</h1>
          <p className={styles.lead}>
            {r.audienceRole} · {r.timeSlotMin} min · difficulty {r.difficulty}/5
          </p>
        </div>
        <div className={styles.row}>
          {/* A copy of a teammate's rehearsal keeps their plan: no re-plan, and only they can share it. */}
          {!r.sourceId && (
            <button type="button" className={styles.secondaryBtn} onClick={replan} disabled={replanning}>
              <ArrowsClockwise size={16} aria-hidden="true" className={replanning ? styles.spin : undefined} />
              {replanning ? "Re-planning" : "Re-plan"}
            </button>
          )}
          {ready && !r.sourceId && (
            <button type="button" className={styles.secondaryBtn} onClick={toggleShare} disabled={sharing} aria-pressed={r.sharedWithTeam}>
              {r.sharedWithTeam ? <Check size={16} aria-hidden="true" /> : <UsersThree size={16} aria-hidden="true" />}
              {r.sharedWithTeam ? "Shared with team" : "Share with team"}
            </button>
          )}
          {ready && (
            <Link className={`${styles.primaryBtn} ${styles.bigBtn}`} href={`/rehearsals/${r.id}/live`}>
              <Microphone size={18} weight="fill" aria-hidden="true" />
              Start rehearsal
            </Link>
          )}
        </div>
      </div>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {r.sharedWithTeam && (
        <p className={styles.notice}>
          Your team can practise this brief. They see the audience and the questions. Your runs and scores stay private.
        </p>
      )}
      {r.sourceId && (
        <p className={styles.notice}>
          This brief comes from a teammate. Your runs and scores here are yours: the team sees only that you practised.
        </p>
      )}
      {r.planStatus === "FAILED" && <p className={styles.error}>The plan could not be made. Select Re-plan to try again.</p>}
      {r.planStatus === "PLANNING" && <p className={styles.notice}>We are preparing your audience…</p>}
      {r.planStatus === "DRAFT" && <p className={styles.notice}>Your audience is not ready yet. Select Re-plan to prepare it.</p>}

      {ready && plan && sessions.length > 0 && <div style={{ marginBottom: 20 }}>{runs}</div>}

      {ready && plan && (
        <div className={styles.grid2}>
          <section className={styles.card} aria-labelledby="persona-title">
            <div className={local.persona}>
              <span className={local.personaMark} aria-hidden="true">{plan.personaName?.[0] ?? "?"}</span>
              <div>
                <h2 id="persona-title" className={styles.h2} style={{ margin: 0 }}>{plan.personaName}</h2>
                <span className={styles.muted}>{plan.personaRole}</span>
              </div>
            </div>
            <p className={`${local.quote}`} style={{ marginTop: 20 }}>&ldquo;{plan.openingLine}&rdquo;</p>
            {!!plan.panel?.length && (
              <div className={local.panel}>
                <h3 className={local.panelTitle}>Also in the room</h3>
                <ul>
                  {plan.panel.map((m) => (
                    <li key={m.name}>
                      <span className={local.panelMark} aria-hidden="true">{m.name[0]}</span>
                      <span>
                        <b>{m.name}</b>, {m.role}
                        {m.focus && <span className={styles.muted}>. Pushes on {lowerFirst(m.focus)}.</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className={styles.card} aria-labelledby="q-title">
            <h2 id="q-title" className={styles.h2}>Hard questions to expect</h2>
            <ol className={local.questions}>
              {plan.hardQuestions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ol>
          </section>

          <section className={`${styles.card} ${styles.cardMist}`} aria-labelledby="deck-title">
            <h2 id="deck-title" className={styles.h2}>What they know</h2>
            <p className={local.summary}>{plan.deckSummary}</p>
          </section>

          {sessions.length === 0 && runs}
        </div>
      )}
    </>
  );
}
