"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { backend, currentUser } from "@/lib/backend";
import { SignOut, SquaresFour, X } from "@phosphor-icons/react";
import styles from "./UserMenu.module.css";

export type Profile = { name: string; email: string };

/** The signed-in user's name and email, or null when signed out. undefined while checking. */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    currentUser()
      .then((u) => live && setProfile(u ? { name: u.name ?? "", email: u.email ?? "" } : null))
      .catch(() => live && setProfile(null));
    return () => {
      live = false;
    };
  }, []);

  return profile;
}

const initial = (p: Profile) => (p.name.trim() || p.email).charAt(0).toUpperCase() || "?";

type Props = {
  profile: Profile;
  /** Where to go after sign out. */
  afterSignOut: string;
  /** Classes for the sign-out button, so it matches the bar it sits in. */
  signOutClassName?: string;
  /** Extra content inside the sign-out button (for example a LiquidGlass layer). */
  signOutBackdrop?: ReactNode;
  /** Hide the "Sign out" label on small screens and keep only the icon. */
  compactSignOut?: boolean;
};

/** Avatar with the user's initial (opens a profile dialog) and a sign-out button. */
export function UserMenu({ profile, afterSignOut, signOutClassName, signOutBackdrop, compactSignOut }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);

  async function onSignOut() {
    setBusy(true);
    try {
      await backend().auth.signOut();
      dialog.current?.close();
      // A full page load, not a client navigation: it drops every signed-in state
      // (this nav's profile, the router cache), even when afterSignOut is the current page.
      window.location.replace(afterSignOut);
    } catch {
      setBusy(false);
    }
  }

  return (
    <div className={styles.menu}>
      <button
        type="button"
        className={styles.avatar}
        onClick={() => dialog.current?.showModal()}
        aria-label={`Your profile: ${profile.name || profile.email}`}
        aria-haspopup="dialog"
      >
        {initial(profile)}
      </button>
      <button type="button" className={signOutClassName} onClick={onSignOut} disabled={busy} aria-label="Sign out">
        {signOutBackdrop}
        <SignOut size={16} aria-hidden="true" />
        <span className={compactSignOut ? styles.labelSm : undefined}>Sign out</span>
      </button>

      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="profile-title"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className={styles.card}>
          <div className={styles.head}>
            <span className={`${styles.avatar} ${styles.avatarLg}`} aria-hidden="true">
              {initial(profile)}
            </span>
            <button type="button" className={styles.close} onClick={() => dialog.current?.close()} aria-label="Close">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <h2 id="profile-title" className={styles.title}>
            Your profile
          </h2>
          <dl className={styles.details}>
            <div>
              <dt>Name</dt>
              <dd>{profile.name || "Not set"}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{profile.email}</dd>
            </div>
          </dl>
          <div className={styles.actions}>
            <Link className={styles.primary} href="/dashboard" onClick={() => dialog.current?.close()}>
              <SquaresFour size={16} aria-hidden="true" />
              Dashboard
            </Link>
            <button type="button" className={styles.secondary} onClick={onSignOut} disabled={busy}>
              <SignOut size={16} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
