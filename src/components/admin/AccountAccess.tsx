"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/data";
import styles from "@/components/app/app.module.css";
import local from "./admin.module.css";

/** Deactivate (asks first) or activate one account. The server checks that the caller is an admin. */
export function AccountAccess({ id, name, active }: { id: string; name: string; active: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function change(next: boolean) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/admin/users/${encodeURIComponent(id)}`, { method: "PATCH", body: { active: next } });
      dialog.current?.close();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!active) {
    return (
      <>
        <button type="button" className={`${styles.secondaryBtn} ${local.act}`} disabled={busy} onClick={() => change(true)} aria-label={`Activate ${name}`}>
          Activate
        </button>
        {error && <span role="alert" className={`${styles.small} ${local.actError}`}>{error}</span>}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        className={`${styles.secondaryBtn} ${local.act}`}
        onClick={() => {
          setError("");
          dialog.current?.showModal();
        }}
        aria-label={`Deactivate ${name}`}
      >
        Deactivate
      </button>
      <dialog
        ref={dialog}
        className={local.dialog}
        aria-label={`Deactivate ${name}?`}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className={local.dialogBody}>
          <h2 className={styles.h2}>Deactivate {name}?</h2>
          <p className={styles.muted}>
            They are signed out and cannot sign in again until you activate the account. Their rehearsals and scores are
            kept.
          </p>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <div className={styles.row}>
            <button type="button" className={styles.dangerBtn} disabled={busy} onClick={() => change(false)}>
              Deactivate
            </button>
            <button type="button" className={styles.secondaryBtn} onClick={() => dialog.current?.close()}>
              Cancel
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
