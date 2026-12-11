"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, EnvelopeSimple, LockSimple, User, UsersThree } from "@phosphor-icons/react";
import { authErrorMessage } from "@/lib/auth-errors";
import { backend, currentUser } from "@/lib/backend";
import { api, clearPendingInvite, pendingInvite } from "@/lib/data";
import { PasswordField, SubmitButton, TextField } from "./fields";
import styles from "./form.module.css";

const steps = ["Your account", "Verify email", "Your team"] as const;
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
  const [resent, setResent] = useState(false);
  // Back from the email link in another browser: verified, but not signed in here.
  const [verifiedElsewhere, setVerifiedElsewhere] = useState(false);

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

  /*
    The verification link comes back to /sign-up?verified=1, signed in. Join the invited team,
    or go on to name the team. Read the URL after hydration: the page is prerendered.
  */
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("verified")) return;
    let live = true;
    (async () => {
      const user = await currentUser().catch(() => null);
      if (!live) return;
      if (!user) {
        setVerifiedElsewhere(true);
        setStep(1);
        return;
      }
      if (await joinInvitedTeam()) return;
      if (live) setStep(2);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, on return from the link
  }, []);

  // The link opens /sign-up?verified=1 on this site; the backend only accepts trusted origins.
  const callbackURL = () => `${window.location.origin}/sign-up?verified=1`;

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
      // Email verification is on (amplify.jsonc): no session yet, the backend emails a link.
      const { error: signUpError } = await backend().auth.signUp.email({
        email: email.trim(),
        password,
        name: name.trim(),
        callbackURL: callbackURL(),
      });
      if (signUpError) {
        setError(authErrorMessage(signUpError));
        return;
      }
      setStep(1);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // Verified on another device (a phone): sign in here with the password just typed, then go on.
  async function continueAfterVerify() {
    setError(undefined);
    setBusy(true);
    try {
      const { error: signInError } = await backend().auth.signIn.email({ email: email.trim(), password });
      if (signInError) {
        setError(
          signInError.code === "EMAIL_NOT_VERIFIED"
            ? "Your email is not verified yet. Open the link in the email, then try again."
            : authErrorMessage(signInError),
        );
        return;
      }
      if (await joinInvitedTeam()) return;
      setStep(2);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError(undefined);
    const { error: resendError } = await backend().auth.resendVerificationEmail({
      email: email.trim(),
      callbackURL: callbackURL(),
    });
    if (resendError) return setError(authErrorMessage(resendError));
    setResent(true);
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
              {verifiedElsewhere ? (
                <>
                  Email <em>verified</em>.
                </>
              ) : (
                <>
                  Check your <em>email</em>.
                </>
              )}
            </h1>
            <p className={styles.sub} aria-live="polite">
              {verifiedElsewhere
                ? "Sign in, then name your team and invite your colleagues."
                : <>We sent a link to <strong>{email || "your email"}</strong>. Open it to verify your email and continue. It can take a minute.</>}
            </p>
          </div>
          {verifiedElsewhere ? (
            <Link className={styles.primary} href="/sign-in?next=/team">
              Sign in
            </Link>
          ) : (
            <>
            <button type="button" className={styles.primary} onClick={continueAfterVerify} disabled={busy}>
              {busy ? "Checking" : "I've verified my email"}
            </button>
            <p className={styles.alt} aria-live="polite">
              {resent ? (
                "We sent a new link."
              ) : (
                <>
                  No email?{" "}
                  <button type="button" className={styles.textButton} onClick={resend}>
                    Send a new link
                  </button>
                </>
              )}
            </p>
            </>
          )}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
        </>
      )}

      {step === 2 && (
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
