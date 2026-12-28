/** An auth error from the Amplify Gen 3 SDK: `{ code, status, message }`. */
type AuthError = { code?: string; status?: number; message?: string } | null | undefined;

/** Turns Amplify Gen 3 sign-in errors into short, calm messages for the auth forms. */
export function authErrorMessage(error: AuthError | unknown): string {
  const e = (error ?? {}) as { code?: string; status?: number };
  if (e.status === 0) return "We cannot reach the server. Check your connection and try again.";
  switch (e.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email and password do not match.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
    case "USER_ALREADY_EXISTS":
      return "An account with this email already exists. Sign in instead.";
    case "BANNED_USER":
      return "This account is deactivated. Contact the GRWU team if you think this is a mistake.";
    case "EMAIL_NOT_VERIFIED":
      return "Verify your email first. We sent you a new link; it can take a minute.";
    case "INVALID_CALLBACK_URL":
      return "This page cannot send a verification link. Contact help.";
    case "PASSWORD_TOO_SHORT":
      return "Use a password of 8 characters or more.";
    case "PASSWORD_TOO_LONG":
      return "That password is too long.";
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    case "INVALID_TOKEN":
      return "This reset link is not valid any more. Ask for a new one.";
    case "over_request_rate_limit":
    case "TOO_MANY_REQUESTS":
      return "Too many attempts. Wait a minute, then try again.";
    default:
      return e.status === 429 ? "Too many attempts. Wait a minute, then try again." : "Something went wrong. Try again.";
  }
}

/**
 * Only allow redirects to paths inside this site. A path starts with one "/". Browsers read a
 * backslash as a slash, so "/\\evil.example" would leave the site: any backslash is refused,
 * and so is any control character (a tab or a line break inside the address is ignored by browsers).
 */
export function safeNext(raw: string | null, fallback = "/dashboard") {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f]/.test(raw)) return fallback;
  return raw;
}
