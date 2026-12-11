"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UsersThree } from "@phosphor-icons/react";
import { LogoMark } from "@/components/brand/Logo";
import { currentUser } from "@/lib/backend";
import { api, clearPendingInvite, INVITE_TOKEN_KEY } from "@/lib/data";
import styles from "@/components/app/app.module.css";

type State =
  | { kind: "loading" }
  | { kind: "invalid" }
  | { kind: "ready"; teamName: string; signedIn: boolean; token: string };

/** Public invite landing page: /join?token=... */
export function JoinTeam() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    (async () => {
      if (!token) return setState({ kind: "invalid" });
      const signedIn = !!(await currentUser().catch(() => null));
      try {
        const info = await api<{ valid: boolean; teamName?: string }>("/api/invites/info", { body: { token } });
        if (!info.valid) return setState({ kind: "invalid" });
        try {
          sessionStorage.setItem(INVITE_TOKEN_KEY, token);
        } catch {
          // Storage blocked: the signed-in path still works.
        }
        setState({ kind: "ready", teamName: info.teamName ?? "a team", signedIn, token });
      } catch {
        setState({ kind: "invalid" });
      }
    })();
  }, []);

  async function join() {
    if (state.kind !== "ready") return;
    setBusy(true);
    setError(undefined);
    try {
      await api("/api/invites/accept", { body: { token: state.token } });
      clearPendingInvite();
      router.replace("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join the team.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.top} style={{ gridTemplateColumns: "1fr" }}>
        <Link className={styles.logo} href="/" aria-label="GRWU home">
          <LogoMark variant="onLight" />
          GRWU
        </Link>
      </header>
      <main className={styles.main} style={{ maxWidth: 560 }}>
        {state.kind === "loading" && <p className={styles.muted}>Checking your invite…</p>}

        {state.kind === "invalid" && (
          <div className={styles.empty}>
            <b>This invite link is not valid any more.</b>
            <span className={styles.muted}>It may have expired or been used. Ask the team owner for a new link.</span>
            <Link className={styles.secondaryBtn} href="/">Go to GRWU</Link>
          </div>
        )}

        {state.kind === "ready" && (
          <div className={styles.stack}>
            <span className={styles.avatar} style={{ width: 52, height: 52 }} aria-hidden="true">
              <UsersThree size={24} />
            </span>
            <h1 className={styles.title}>
              Join <em>{state.teamName}</em>.
            </h1>
            <p className={styles.lead} style={{ marginTop: 0 }}>
              Rehearse your presentations, customer calls and client dry runs with a live AI audience. Your practice stays private
              until you choose to share it.
            </p>
            {error && <p className={styles.error} role="alert">{error}</p>}
            {state.signedIn ? (
              <div className={styles.row}>
                <button type="button" className={`${styles.primaryBtn} ${styles.bigBtn}`} onClick={join} disabled={busy}>
                  {busy ? "Joining" : "Join team"}
                </button>
              </div>
            ) : (
              <div className={styles.row}>
                <Link className={`${styles.primaryBtn} ${styles.bigBtn}`} href="/sign-up">Create an account</Link>
                <Link className={`${styles.secondaryBtn} ${styles.bigBtn}`} href="/sign-in">I have an account</Link>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
