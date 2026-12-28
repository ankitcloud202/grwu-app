"use client";

import { useState } from "react";
import { api } from "@/lib/data";
import styles from "./form.module.css";

/*
  Shown in place of the sign-in form when the account is deactivated. The auth server says so only
  after the right password, so nobody can use this screen to look up other people's accounts.
*/
export function DeactivatedNotice({ email, password, onBack }: { email: string; password: string; onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();

  async function ask() {
    setBusy(true);
    setError(undefined);
    try {
      await api("/api/account/activation", { body: { email, password } });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.head} role="status">
        <h1 className={styles.title}>
          {sent ? (
            <>
              Request <em>sent</em>.
            </>
          ) : (
            <>
              Your account is <em>deactivated</em>.
            </>
          )}
        </h1>
        <p className={styles.sub}>
          {sent
            ? "The GRWU team will look at it. Try to sign in again later."
            : "You cannot sign in right now. Your rehearsals and scores are safe. If you think this is a mistake, ask us to activate it again."}
        </p>
      </div>
      {!sent && (
        <button type="button" className={styles.primary} onClick={ask} disabled={busy}>
          {busy ? "Sending" : "Ask to activate"}
        </button>
      )}
      {error && (
        <p className={styles.error} role="alert" style={{ marginTop: 16 }}>
          {error}
        </p>
      )}
      <p className={styles.alt}>
        <button type="button" className={styles.textButton} onClick={onBack}>
          Back to sign in
        </button>
      </p>
    </>
  );
}
