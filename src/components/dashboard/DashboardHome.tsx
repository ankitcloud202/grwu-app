"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Microphone, Plus } from "@phosphor-icons/react";
import { AppShell } from "@/components/app/AppShell";
import { backend, currentUser, rows } from "@/lib/backend";
import { api, FEEDBACK_COLS, REHEARSAL_COLS, TYPE_LABEL, type Feedback, type Rehearsal, type TeamInfo } from "@/lib/data";
import styles from "@/components/app/app.module.css";

type Activity = {
  members: {
    userId: string;
    displayName?: string;
    email: string;
    role: string;
    sessions30d: number;
    lastSessionAt: string | null;
    shared: { sessionId: string; readiness: number; createdAt: string }[];
  }[];
};

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "Not yet";

/** Signed-in home: my rehearsals, and for owners the team's activity. */
export function DashboardHome() {
  const [name, setName] = useState("");
  const [team, setTeam] = useState<TeamInfo | null>(null);
  const [rehearsals, setRehearsals] = useState<Rehearsal[] | null>(null);
  const [latest, setLatest] = useState<Record<string, number>>({});
  const [activity, setActivity] = useState<Activity | null>(null);

  useEffect(() => {
    currentUser()
      .then((u) => setName(u?.name?.split(" ")[0] ?? ""))
      .catch(() => undefined);
    (async () => {
      const t = await api<TeamInfo>("/api/team").catch(() => null);
      setTeam(t);
      // Row level security returns only this user's rehearsals and feedback.
      const db = backend();
      const mine = await db.from("rehearsals").select(REHEARSAL_COLS).order("created_at", { ascending: false });
      setRehearsals(mine.error ? [] : rows<Rehearsal[]>(mine));
      const fbRes = await db.from("feedback").select(FEEDBACK_COLS).order("created_at", { ascending: false });
      const fb = fbRes.error ? [] : rows<Feedback[]>(fbRes);
      const best: Record<string, number> = {};
      fb.forEach((f) => {
        if (!(f.rehearsalId in best)) best[f.rehearsalId] = f.readiness;
      });
      setLatest(best);
      if (t?.role === "OWNER") setActivity(await api<Activity>("/api/team/activity").catch(() => null));
    })();
  }, []);

  return (
    <AppShell>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>
            {name ? <>Hi, <em>{name}</em>.</> : <>Your <em>rehearsals</em>.</>}
          </h1>
          <p className={styles.lead}>{team?.team ? `${team.team.name} · ${team.role === "OWNER" ? "Owner" : "Member"}` : " "}</p>
        </div>
        <Link className={`${styles.primaryBtn} ${styles.bigBtn}`} href="/rehearsals/new">
          <Plus size={18} weight="bold" aria-hidden="true" />
          New rehearsal
        </Link>
      </div>

      <div className={styles.stack}>
        <section className={styles.card} aria-labelledby="mine-title">
          <h2 id="mine-title" className={styles.h2}>My rehearsals</h2>
          {rehearsals === null ? (
            <p className={styles.muted} style={{ margin: 0 }}>Loading…</p>
          ) : rehearsals.length === 0 ? (
            <div className={styles.empty}>
              <b>No rehearsals yet.</b>
              <span className={styles.muted}>Add your next big meeting. Claude builds the audience from your brief and deck.</span>
              <Link className={styles.primaryBtn} href="/rehearsals/new">Prepare a rehearsal</Link>
            </div>
          ) : (
            <ul className={styles.list}>
              {rehearsals.map((r) => (
                <li key={r.id}>
                  <Link href={`/rehearsals/${r.id}`} className={styles.itemMain}>
                    <b>{r.title}</b>
                    <span className={`${styles.small} ${styles.muted}`}>
                      {TYPE_LABEL[r.type ?? ""]} · {r.audienceRole} · {fmtDate(r.createdAt)}
                    </span>
                  </Link>
                  <div className={styles.row}>
                    {latest[r.id] !== undefined ? (
                      <span className={`${styles.pill} ${latest[r.id] >= 75 ? styles.pillSky : styles.pillPink}`}>Ready {latest[r.id]}</span>
                    ) : (
                      <span className={styles.pill}>{r.planStatus === "READY" ? "Not run yet" : "Preparing"}</span>
                    )}
                    {r.planStatus === "READY" && (
                      <Link className={styles.ghostBtn} href={`/rehearsals/${r.id}/live`} aria-label={`Rehearse ${r.title}`}>
                        <Microphone size={18} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {activity && (
          <section className={styles.card} aria-labelledby="team-title">
            <div className={`${styles.row} ${styles.between}`} style={{ marginBottom: 6 }}>
              <h2 id="team-title" className={styles.h2} style={{ margin: 0 }}>Team activity · last 30 days</h2>
              <Link className={styles.ghostBtn} href="/team">Manage team</Link>
            </div>
            <p className={`${styles.small} ${styles.muted}`} style={{ marginTop: 0 }}>
              You see how often people practise. Scores appear only when someone shares them.
            </p>
            <ul className={styles.list}>
              {activity.members.map((m) => (
                <li key={m.userId}>
                  <span className={styles.itemMain}>
                    <b>{m.displayName || m.email}</b>
                    <span className={`${styles.small} ${styles.muted}`}>
                      {m.sessions30d} {m.sessions30d === 1 ? "run" : "runs"} · last {fmtDate(m.lastSessionAt)}
                    </span>
                  </span>
                  <div className={styles.row}>
                    {m.shared.length > 0 ? (
                      m.shared.slice(-3).map((s) => (
                        <span key={s.sessionId} className={`${styles.pill} ${s.readiness >= 75 ? styles.pillSky : styles.pillPink}`}>
                          Ready {s.readiness}
                        </span>
                      ))
                    ) : (
                      <span className={styles.pill}>Private</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
