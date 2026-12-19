"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Microphone } from "@phosphor-icons/react";
import { api } from "@/lib/data";
import { TYPE_LABEL } from "@/lib/labels";
import type { SharedRehearsal, TeamShared } from "@/lib/shared";
import styles from "@/components/app/app.module.css";

const fmtDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");

/*
  The team's shared rehearsals. "Practise" gives the member their own copy of the brief (or opens
  the one they have), so their runs and scores stay private. The count shows how many people
  finished a run, never a score.
*/
export function SharedRehearsals({ shared, titleId }: { shared: TeamShared; titleId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();

  async function practise(item: SharedRehearsal) {
    if (item.myRehearsalId) {
      router.push(`/rehearsals/${item.myRehearsalId}`);
      return;
    }
    setBusy(item.id);
    setError(undefined);
    try {
      const r = await api<{ id: string }>(`/api/team/rehearsals/${item.id}/practise`, { method: "POST" });
      router.push(`/rehearsals/${r.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open this rehearsal.");
      setBusy(undefined);
    }
  }

  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.h2} style={{ marginBottom: 6 }}>
        Shared with your team
      </h2>
      <p className={`${styles.small} ${styles.muted}`} style={{ marginTop: 0 }}>
        Practise the same meeting as your colleagues. The team sees how many people have practised. Nobody sees your scores.
      </p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {shared.items.length === 0 ? (
        <p className={styles.muted} style={{ margin: 0 }}>
          Nothing is shared yet. Open one of your rehearsals and select Share with team.
        </p>
      ) : (
        <ul className={styles.list}>
          {shared.items.map((item) => (
            <li key={item.id}>
              <span className={styles.itemMain}>
                <b>{item.title}</b>
                <span className={`${styles.small} ${styles.muted}`}>
                  {TYPE_LABEL[item.type] ?? ""} · {item.audienceRole}
                  {item.people > 1 ? ` · ${item.people} in the room` : ""} · {item.mine ? "shared by you" : `from ${item.sharedBy}`}
                  {item.sharedAt ? ` · ${fmtDate(item.sharedAt)}` : ""}
                </span>
              </span>
              <div className={styles.row}>
                <span className={`${styles.pill} ${item.youPractised ? styles.pillSky : ""}`}>
                  {item.practised} of {shared.teamSize} practised
                </span>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => practise(item)}
                  disabled={busy === item.id}
                  aria-label={`${item.myRehearsalId ? "Open" : "Practise"} ${item.title}`}
                >
                  <Microphone size={16} aria-hidden="true" />
                  {busy === item.id ? "Opening" : item.myRehearsalId ? "Open" : "Practise"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
