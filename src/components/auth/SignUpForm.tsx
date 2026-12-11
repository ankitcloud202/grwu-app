"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, EnvelopeSimple, LockSimple, User, UsersThree } from "@phosphor-icons/react";
import { authErrorMessage } from "@/lib/auth-errors";
import { backend } from "@/lib/backend";
import { api, clearPendingInvite, pendingInvite } from "@/lib/data";
import { GoogleButton, PasswordField, SubmitButton, TextField } from "./fields";
import styles from "./form.module.css";

const steps = ["Your account", "Your team"] as const;
const AFTER_SIGN_UP = "/dashboard";

// The backend asks for 8+ characters; the other rules help people pick a strong password.
const passwordRules = [
  { label: "8+ characters", test: (p: string) => p.length >= 8 },
  { label: "A number", test: (p: string) => /\d/.test(p) },
  { label: "Upper and lower case", test: (p: string) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { label: "A symbol", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

export function SignUpForm() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [team, setTeam] = useState("");

  const passwordOk = passwordRules.every((r) => r.test(password));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  async function submitAccount(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!name.trim() || !emailOk) return setError("Enter your name and a valid work email.");
    if (!passwordOk) return setError("Your password does not meet all the rules yet.");
    if (!agreed) return setError("Agree to the Terms and Privacy Policy to continue.");
    setBusy(true);
    try {
      // Email verification is off (amplify.jsonc), so sign-up signs the user in at once.
      const { error: signUpError } = await backend().auth.signUp.email({
        email: email.trim(),
        password,
        name: name.trim(),
      });
      if (signUpError) {
        setError(authErrorMessage(signUpError));
        return;
      }
      if (await joinInvitedTeam()) return;
      setStep(1);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // Signed up from an invite link: join that team and skip naming a team.
  async function joinInvitedTeam() {
    const token = pendingInvite();
    if (!token) return false;
    try {
      await api("/api/invites/accept", { body: { token } });
      clearPendingInvite();
      router.replace(AFTER_SIGN_UP);
      return true;
    } catch (err) {
      clearPendingInvite();
      setError(err instanceof Error ? err.message : "Could not join the invited team.");
      return false;
    }
  }

  async function submitTeam(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!team.trim()) return setError("Give your team a name. You can change it later.");
    setBusy(true);
    try {
      await api("/api/team", { method: "PATCH", body: { name: team.trim() } });
      router.replace(AFTER_SIGN_UP);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the team name.");
    } finally {
      setBusy(false);
    }
  }

  function onGoogle() {
    // TODO: add Google under backend.auth.socialProviders in amplify.jsonc, then call
    // backend().auth.signIn.social({ provider: "google" }) here. New Google users go to step 2.
    setError("Google sign-up is not set up yet. Use your email for now.");
  }

  return (
    <>
      <ol className={styles.stepper} aria-label="Sign-up progress">
        {steps.map((label, i) => (
          <li
            key={label}
            className={`${styles.step} ${i === step ? styles.stepActive : ""} ${i < step ? styles.stepDone : ""}`}
            aria-current={i === step ? "step" : undefined}
          >
            <span className={styles.dot}>
              {i < step ? <Check size={16} weight="bold" aria-hidden="true" /> : i + 1}
            </span>
            <span className={styles.stepLabel}>{label}</span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          <div className={styles.head}>
            <h1 className={styles.title}>
              Walk in <em>ready</em>.
            </h1>
            <p className={styles.sub}>
              Make your account, then invite your team. Everyone rehearses their own big moments.
            </p>
          </div>

          <form className={styles.form} onSubmit={submitAccount} noValidate>
            <GoogleButton onClick={onGoogle} label="Sign up with Google" />
            <div className={styles.divider}>or</div>

            <TextField
              id="signup-name"
              name="name"
              label="Full name"
              placeholder="Alex Morgan"
              autoComplete="name"
              icon={<User size={20} aria-hidden="true" />}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <TextField
              id="signup-email"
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
              id="signup-password"
              name="password"
              label="Password"
              placeholder="Make a strong password"
              autoComplete="new-password"
              icon={<LockSimple size={20} aria-hidden="true" />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              after={
                <ul className={styles.rules} aria-label="Password rules">
                  {passwordRules.map((r) => {
                    const met = r.test(password);
                    return (
                      <li key={r.label} className={met ? styles.ruleMet : undefined}>
                        <span className={styles.ruleMark}>
                          <Check size={10} weight="bold" aria-hidden="true" />
                        </span>
                        {r.label}
                        <span className="sr-only">{met ? " (done)" : ""}</span>
                      </li>
                    );
                  })}
                </ul>
              }
            />

            <label className={styles.check}>
              <input
                id="signup-terms"
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span>
                I agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
              </span>
            </label>

            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}

            <SubmitButton busy={busy}>{busy ? "Creating account" : "Continue"}</SubmitButton>
          </form>

          <p className={styles.alt}>
            Already have an account? <Link href="/sign-in">Sign in</Link>
          </p>
        </>
      )}

      {step === 1 && (
        <>
          <div className={styles.head}>
            <h1 className={styles.title}>
              Name your <em>team</em>.
            </h1>
            <p className={styles.sub}>
              You are the team owner. After this, you can invite colleagues by email.
            </p>
          </div>

          <form className={styles.form} onSubmit={submitTeam} noValidate>
            <TextField
              id="signup-team"
              name="team"
              label="Team name"
              placeholder="Acme sales team"
              autoComplete="organization"
              icon={<UsersThree size={20} aria-hidden="true" />}
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              required
            />

            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}

            <SubmitButton busy={busy}>{busy ? "Setting up" : "Create team"}</SubmitButton>
          </form>
        </>
      )}
    </>
  );
}
