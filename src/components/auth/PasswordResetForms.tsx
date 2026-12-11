"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EnvelopeSimple, LockSimple } from "@phosphor-icons/react";
import { authErrorMessage } from "@/lib/auth-errors";
import { backend } from "@/lib/backend";
import { PasswordField, SubmitButton, TextField } from "./fields";
import styles from "./form.module.css";

/** Asks the backend to email a reset link that opens /reset-password. */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Enter a valid email address.");
    setBusy(true);
    try {
      const { error: resetError } = await backend().auth.requestPasswordReset({
        email: email.trim(),
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) return setError(authErrorMessage(resetError));
      setSent(true);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.head}>
        <h1 className={styles.title}>
          Reset your <em>password</em>.
        </h1>
        <p className={styles.sub} aria-live="polite">
          {sent
            ? "If there is an account for that email, a reset link is on its way. It can take a minute."
            : "Enter your email and we will send you a link to set a new password."}
        </p>
      </div>
      {!sent && (
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <TextField
            id="forgot-email"
            name="email"
            type="email"
            label="Work email"
            placeholder="you@company.com"
            autoComplete="email"
            icon={<EnvelopeSimple size={20} aria-hidden="true" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <SubmitButton busy={busy}>{busy ? "Sending" : "Send reset link"}</SubmitButton>
        </form>
      )}
      <p className={styles.alt}>
        Remembered it? <Link href="/sign-in">Sign in</Link>
      </p>
    </>
  );
}

/** The page the reset email opens: `/reset-password?token=...`. */
export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return setError("This reset link is not complete. Ask for a new one.");
    if (password.length < 8) return setError("Use a password of 8 characters or more.");
    setBusy(true);
    try {
      const { error: resetError } = await backend().auth.resetPassword({ token, newPassword: password });
      if (resetError) return setError(authErrorMessage(resetError));
      router.replace("/sign-in?reset=1");
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.head}>
        <h1 className={styles.title}>
          Choose a new <em>password</em>.
        </h1>
        <p className={styles.sub}>Then sign in with it.</p>
      </div>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <PasswordField
          id="reset-password"
          name="password"
          label="New password"
          placeholder="8 characters or more"
          autoComplete="new-password"
          icon={<LockSimple size={20} aria-hidden="true" />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <SubmitButton busy={busy}>{busy ? "Saving" : "Save password"}</SubmitButton>
      </form>
    </>
  );
}
