import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "@aws-amplifygen3/auth-js/server";

/*
  Route protection (Next.js 16 Proxy, formerly Middleware).
  - Public: the landing page, invite links (/join), the auth pages and the public API routes.
  - Everything else needs a session cookie; others are sent to /sign-in?next=<path>.
  - Signed-in users who open /sign-in or /sign-up go to the dashboard instead.
  This is an optimistic check on the cookie only. Every API route checks the session itself.
*/

const PUBLIC_PATHS = new Set(["/", "/join", "/reset-password", "/terms", "/privacy", "/api/invites/info", "/api/account/activation"]);
const AUTH_PATHS = new Set(["/sign-in", "/sign-up", "/forgot-password"]);
const AFTER_SIGN_IN = "/dashboard";

function hasSession(request: NextRequest) {
  const baseUrl = process.env.AMPLIFY_BACKEND_URL;
  if (!baseUrl) return false;
  // Finds the browser client's session cookie (deployed, token mode) or, failing that,
  // the backend's own cookie (local stack, cookie mode).
  return getSessionCookie(request, { baseUrl: `${baseUrl}/auth` }) !== null;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  const signedIn = hasSession(request);
  if (AUTH_PATHS.has(pathname)) {
    // The email verification link returns to /sign-up?verified=1, signed in, to finish sign-up.
    const verifying = pathname === "/sign-up" && request.nextUrl.searchParams.has("verified");
    // A page found that the session has ended (signed out elsewhere, or deactivated) but the old
    // cookie is still here. Let the person sign in, or the two pages would redirect for ever.
    const ended = pathname === "/sign-in" && request.nextUrl.searchParams.has("ended");
    return signedIn && !verifying && !ended ? NextResponse.redirect(new URL(AFTER_SIGN_IN, request.url)) : NextResponse.next();
  }
  if (signedIn) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: { code: "SIGNED_OUT", message: "Sign in again to continue." } }, { status: 401 });
  }
  const signIn = new URL("/sign-in", request.url);
  signIn.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(signIn);
}

export const config = {
  // Skip Next internals and static files (anything with a file extension, e.g. icon.svg).
  matcher: ["/((?!_next/static|_next/image|.*\\.[\\w]+$).*)"],
};
