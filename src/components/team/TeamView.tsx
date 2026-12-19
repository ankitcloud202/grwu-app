"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Copy, LinkSimple, Trash, UserMinus } from "@phosphor-icons/react";
import { api, type TeamInfo } from "@/lib/data";
import type { TeamShared } from "@/lib/shared";
import { SharedRehearsals } from "./SharedRehearsals";
import styles from "@/components/app/app.module.css";
import form from "@/components/auth/form.module.css";

const initials = (s?: string) =>
  (s ?? "?")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function TeamView() {
  const [info, setInfo] = useState<TeamInfo | null>(null);
  const [shared, setShared] = useState<TeamShared>();
  const [error, setError] = useState<string>();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [link, setLink] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const t = await api<TeamInfo>("/api/team");
      setInfo(t);
      setName(t.team?.name ?? "");
      // The page still works when this list cannot load.
      api<TeamShared>("/api/team/rehearsals").then(setShared, () => undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your team.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on mount
    load();
  }, [load]);

  const isOwner = info?.role === "OWNER";

  async function rename(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(undefined);
    try {
      await api("/api/team", { method: "PATCH", body: { name } });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rename the team.");
    } finally {
      setSaving(false);
    }
  }

  async function newLink() {
    setBusy(true);
    setError(undefined);
    setCopied(false);
    try {
      const r = await api<{ token: string }>("/api/team/invites", { method: "POST" });
      const url = `${window.location.origin}/join?token=${encodeURIComponent(r.token)}`;
      setLink(url);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not make an invite link.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function revoke(id: string) {
    await api(`/api/team/invites/${id}`, { method: "DELETE" }).catch((e) => setError(e.message));
    await load();
  }

  async function remove(id: string) {
    await api(`/api/team/members/${id}`, { method: "DELETE" }).catch((e) => setError(e.message));
    await load();
  }

  if (!info) {
    return error ? <p className={styles.error}>{error}</p> : <p className={styles.muted}>Loading your team…</p>;
  }

  if (!info.team) {
    return (
      <div className={styles.empty}>
        <b>You are not in a team yet.</b>
        <span className={styles.muted}>Ask your team owner for an invite link.</span>
      </div>
    );
  }

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>
            {info.team.name}
          </h1>
          <p className={styles.lead}>
            {info.members?.length ?? 1} {info.members?.length === 1 ? "person" : "people"} ·{" "}
            {isOwner ? "You are the owner." : "You are a member."}
          </p>
        </div>
      </div>

      {error && <p className={styles.error} role="alert">{error}</p>}

      {shared && (shared.teamSize > 1 || shared.items.length > 0) && (
        <div style={{ marginBottom: 20 }}>
          <SharedRehearsals shared={shared} titleId="shared-title" />
        </div>
      )}

      <div className={styles.grid2}>
        <section className={styles.card} aria-labelledby="members-title">
          <h2 id="members-title" className={styles.h2}>Members</h2>
          <ul className={styles.list}>
            {info.members?.map((m) => (
              <li key={m.id}>
                <div className={styles.row}>
                  <span className={styles.avatar} aria-hidden="true">{initials(m.displayName || m.email)}</span>
                  <span className={styles.itemMain}>
                    <b>{m.displayName || m.email}</b>
                    <span className={`${styles.muted} ${styles.small}`}>{m.email}</span>
                  </span>
                </div>
                <div className={styles.row}>
                  <span className={`${styles.pill} ${m.role === "OWNER" ? styles.pillInk : ""}`}>
                    {m.role === "OWNER" ? "Owner" : "Member"}
                  </span>
                  {isOwner && m.role !== "OWNER" && (
                    <button type="button" className={styles.ghostBtn} onClick={() => remove(m.id)} aria-label={`Remove ${m.email}`}>
                      <UserMinus size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {isOwner && (
          <div className={styles.stack}>
            <section className={styles.card} aria-labelledby="invite-title">
              <h2 id="invite-title" className={styles.h2}>Invite a colleague</h2>
              <p className={`${styles.muted} ${styles.small}`} style={{ margin: "0 0 16px" }}>
                Make a one-time link and send it in Slack, Teams or email. It works for one person and expires in 7 days.
              </p>
              <button type="button" className={styles.primaryBtn} onClick={newLink} disabled={busy}>
                <LinkSimple size={16} aria-hidden="true" />
                {busy ? "Making link" : "Make invite link"}
              </button>
              {link && (
                <div className={styles.notice} style={{ marginTop: 16, alignItems: "center" }}>
                  <code className={styles.mono} style={{ overflowWrap: "anywhere", flex: 1 }}>{link}</code>
                  <button type="button" className={styles.secondaryBtn} onClick={copy}>
                    {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              )}
              {!!info.invites?.length && (
                <>
                  <h3 className={`${styles.small} ${styles.muted}`} style={{ margin: "20px 0 4px", fontWeight: 500 }}>
                    Open invite links
                  </h3>
                  <ul className={styles.list}>
                    {info.invites.map((i) => (
                      <li key={i.id}>
                        <span className={styles.small}>
                          Made {fmtDate(i.createdAt)} · expires {fmtDate(i.expiresAt)}
                        </span>
                        <button type="button" className={styles.ghostBtn} onClick={() => revoke(i.id)} aria-label="Cancel this invite link">
                          <Trash size={16} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <section className={styles.card} aria-labelledby="rename-title">
              <h2 id="rename-title" className={styles.h2}>Team name</h2>
              <form className={form.form} onSubmit={rename}>
                <input
                  id="team-name"
                  className={form.input}
                  style={{ paddingLeft: 18 }}
                  value={name}
                  maxLength={80}
                  onChange={(e) => setName(e.target.value)}
                  aria-label="Team name"
                />
                <div>
                  <button type="submit" className={styles.secondaryBtn} disabled={saving || !name.trim()}>
                    {saving ? "Saving" : "Save name"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
