import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Microphone, Plus } from "@phosphor-icons/react/ssr";
import { currentUser } from "@/lib/server/auth";
import { dashboard, type Dashboard } from "@/lib/server/dashboard";
import { TYPE_LABEL } from "@/lib/labels";
import { SharedRehearsals } from "@/components/team/SharedRehearsals";
import styles from "@/components/app/app.module.css";
import local from "./dashboard.module.css";

/*
  Signed-in home: my rehearsals and, for owners, the team's activity. It renders on the server:
  the page shell and DashboardSkeleton arrive at once, then this part streams in when the
  queries finish (src/lib/server/dashboard.ts runs them in parallel next to the database).
*/

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "Not yet";

function NewRehearsalButton() {
  return (
    <Link className={`${styles.primaryBtn} ${styles.bigBtn}`} href="/rehearsals/new">
      <Plus size={18} weight="bold" aria-hidden="true" />
      New rehearsal
    </Link>
  );
}

/** Shown until the data arrives: the same layout, in grey. */
export function DashboardSkeleton() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        Loading your dashboard
      </p>
      <div className={styles.head}>
        <div className={local.skHead} aria-hidden="true">
          <span className={`${local.sk} ${local.skTitle}`} />
          <span className={`${local.sk} ${local.skLead}`} />
        </div>
        <NewRehearsalButton />
      </div>
      <div className={styles.stack} aria-hidden="true">
        <section className={styles.card}>
          <h2 className={styles.h2}>My rehearsals</h2>
          <ul className={styles.list}>
            {[62, 48, 55].map((width) => (
              <li key={width}>
                <span className={`${styles.itemMain} ${local.skItem}`}>
                  <span className={`${local.sk} ${local.skName}`} style={{ width: `${width}%` }} />
                  <span className={`${local.sk} ${local.skMeta}`} />
                </span>
                <span className={`${local.sk} ${local.skPill}`} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export async function DashboardHome() {
  // Per request, never prerendered: it reads the session, and the sign-in check uses the clock.
  await connection();
  const caller = await currentUser();
  if (!caller) redirect("/sign-in?ended=1&next=/dashboard");

  let data: Dashboard;
  try {
    data = await dashboard(caller);
  } catch (err) {
    console.error("dashboard failed", err);
    return (
      <>
        <div className={styles.head}>
          <h1 className={styles.title}>
            Your <em>rehearsals</em>.
          </h1>
          <NewRehearsalButton />
        </div>
        <section className={styles.card} role="alert">
          <b>We could not load your rehearsals.</b>
          <p className={styles.muted} style={{ marginBottom: 0 }}>
            Refresh the page to try again.
          </p>
        </section>
      </>
    );
  }

  const { firstName, team, rehearsals, activity, shared } = data;
  return (
    <>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>
            {firstName ? (
              <>
                Hi, <em>{firstName}</em>.
              </>
            ) : (
              <>
                Your <em>rehearsals</em>.
              </>
            )}
          </h1>
          <p className={styles.lead}>
            {team.name} · {team.role === "OWNER" ? "Owner" : "Member"}
          </p>
        </div>
        <NewRehearsalButton />
      </div>

      <div className={styles.stack}>
        <section className={styles.card} aria-labelledby="mine-title">
          <h2 id="mine-title" className={styles.h2}>
            My rehearsals
          </h2>
          {rehearsals.length === 0 ? (
            <div className={styles.empty}>
              <b>No rehearsals yet.</b>
              <span className={styles.muted}>Add your next big meeting. We build the audience from your brief and deck.</span>
              <Link className={styles.primaryBtn} href="/rehearsals/new">
                Prepare a rehearsal
              </Link>
            </div>
          ) : (
            <ul className={styles.list}>
              {rehearsals.map((r) => (
                <li key={r.id} className={styles.stretchItem}>
                  {/* The link covers the whole row; the microphone button sits above it. */}
                  <Link href={`/rehearsals/${r.id}`} className={`${styles.itemMain} ${styles.stretchLink}`}>
                    <b>{r.title}</b>
                    <span className={`${styles.small} ${styles.muted}`}>
                      {TYPE_LABEL[r.type] ?? ""} · {r.audienceRole} · {fmtDate(r.createdAt)}
                    </span>
                  </Link>
                  <div className={styles.row}>
                    {r.readiness !== null ? (
                      <span className={`${styles.pill} ${r.readiness >= 75 ? styles.pillSky : styles.pillPink}`}>Ready {r.readiness}</span>
                    ) : (
                      <span className={styles.pill}>{r.planStatus === "READY" ? "Not run yet" : "Preparing"}</span>
                    )}
                    {r.planStatus === "READY" && (
                      <Link className={`${styles.ghostBtn} ${styles.aboveStretch}`} href={`/rehearsals/${r.id}/live`} aria-label={`Rehearse ${r.title}`}>
                        <Microphone size={18} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* A team of one has nobody to share with yet. */}
        {(shared.teamSize > 1 || shared.items.length > 0) && <SharedRehearsals shared={shared} titleId="shared-title" />}

        {activity && (
          <section className={styles.card} aria-labelledby="team-title">
            <div className={`${styles.row} ${styles.between}`} style={{ marginBottom: 6 }}>
              <h2 id="team-title" className={styles.h2} style={{ margin: 0 }}>
                Team activity · last 30 days
              </h2>
              <Link className={styles.ghostBtn} href="/team">
                Manage team
              </Link>
            </div>
            <p className={`${styles.small} ${styles.muted}`} style={{ marginTop: 0 }}>
              You see how often people practise. Scores appear only when someone shares them.
            </p>
            <ul className={styles.list}>
              {activity.map((m) => (
                <li key={m.userId}>
                  <span className={styles.itemMain}>
                    <b>{m.name}</b>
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
    </>
  );
}
