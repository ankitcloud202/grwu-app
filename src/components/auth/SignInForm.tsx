"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EnvelopeSimple, LockSimple } from "@phosphor-icons/react";
import { authErrorMessage, safeNext } from "@/lib/auth-errors";
import { backend } from "@/lib/backend";
import { api, clearPendingInvite, pendingInvite } from "@/lib/data";
import { GoogleButton, PasswordField, SubmitButton, TextField } from "./fields";
import styles from "./form.module.css";

export function SignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      const { error: signInError } = await backend().auth.signIn.email({ email: email.trim(), password });
      if (signInError) {
        setError(authErrorMessage(signInError));
        return;
      }
      const token = pendingInvite();
      if (token) {
        clearPendingInvite();
        try {
          await api("/api/invites/accept", { body: { token } });
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not join the invited team.");
          return;
        }
      }
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(safeNext(next));
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function onGoogle() {
    // TODO: add Google under backend.auth.socialProviders in amplify.jsonc, then call
    // backend().auth.signIn.social({ provider: "google" }) here.
    setError("Google sign-in is not set up yet. Use your email for now.");
  }

  return (
    <>
      <div className={styles.head}>
        <h1 className={styles.title}>
          Your next room is <em>waiting</em>.
        </h1>
        <p className={styles.sub}>Sign in to rehearse with your AI audience and see your readiness.</p>
      </div>

      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <GoogleButton onClick={onGoogle} label="Continue with Google" />
        <div className={styles.divider}>or</div>

        <TextField
          id="signin-email"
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

        <PasswordField
          id="signin-password"
          name="password"
          label="Password"
          placeholder="Your password"
          autoComplete="current-password"
          icon={<LockSimple size={20} aria-hidden="true" />}
          labelAction={
            <Link className={styles.labelLink} href="/forgot-password">
              Forgot password?
            </Link>
          }
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <SubmitButton busy={busy}>{busy ? "Signing in" : "Sign in"}</SubmitButton>
      </form>

      <p className={styles.alt}>
        New to GRWU? <Link href="/sign-up">Create an account</Link>
      </p>
    </>
  );
}
