import "server-only";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { countSessions, isAdminEmail, isListed, type ActivationRequest, type AdminAccount, type AdminRun, type AdminUserRow } from "@/lib/admin";
import type { Caller } from "./auth";
import { adminDb, must } from "./db";
import { env } from "./env";
import { ApiError } from "./http";

/*
  The admin page's data: every account and how many sessions it has run. Counts and dates only,
  never a rehearsal, a transcript or a score.

  This reads across all users with service_role, so adminUsers() checks the caller itself. A page
  that forgets the check still gets nothing.
*/

const auth = () => createServerAdmin({ baseUrl: `${env.backendUrl}/auth` });

const PAGE = 1000; // the most rows one Data API read returns

export const isAdmin = (caller: Caller) => isAdminEmail(caller, env.adminEmails);
export const isAdminAccount = (email: string) => isListed(email, env.adminEmails);

function requireAdmin(caller: Caller) {
  if (!isAdmin(caller)) throw new ApiError("NOT_FOUND", "Page not found.", 404);
}

async function allAccounts(): Promise<AdminAccount[]> {
  const admin = auth();
  const accounts: AdminAccount[] = [];
  for (;;) {
    // Sorted by email: it is unique, so no account is missed or repeated between pages.
    const { data, error } = await admin.listUsers({ limit: 100, offset: accounts.length, sortBy: "email" });
    if (error) throw new Error(`list users: ${error.message}`);
    // Only the fields the page shows leave this function.
    for (const u of data.users) {
      accounts.push({
        id: u.id,
        name: u.name ?? "",
        email: u.email ?? "",
        emailVerified: u.emailVerified === true,
        joinedAt: u.createdAt ? new Date(u.createdAt).toISOString() : null,
        active: u.banned !== true,
      });
    }
    if (data.users.length === 0 || accounts.length >= data.total) return accounts;
  }
}

async function allRuns(): Promise<AdminRun[]> {
  const runs: AdminRun[] = [];
  for (;;) {
    const page = must(
      await adminDb()
        .from("sessions")
        .select("user_id, status, started_at")
        .order("started_at")
        .order("id")
        .range(runs.length, runs.length + PAGE - 1),
      "all sessions",
    ) as AdminRun[];
    runs.push(...page);
    if (page.length < PAGE) return runs;
  }
}

export async function adminUsers(caller: Caller): Promise<AdminUserRow[]> {
  requireAdmin(caller);
  const [accounts, runs, requests] = await Promise.all([
    allAccounts(),
    allRuns(),
    adminDb().from("activation_requests").select("user_id, requested_at").order("requested_at").limit(PAGE),
  ]);
  return countSessions(accounts, runs, new Date(), must(requests, "activation requests") as ActivationRequest[]);
}

/*
  Deactivates or activates an account. A deactivated person is signed out everywhere and every
  sign-in is refused (the auth server's own ban). Their data is kept. An admin account cannot be
  deactivated, so nobody can lock the admins out from this page.
*/
export async function setAccountActive(caller: Caller, userId: string, active: unknown) {
  requireAdmin(caller);
  if (typeof active !== "boolean") throw new ApiError("BAD_REQUEST", "Choose activate or deactivate.");

  const { data, error } = await auth().getUser({ id: userId });
  if (error && error.status !== 404) throw new Error(`get user: ${error.message}`);
  const target = data?.user;
  if (!target) throw new ApiError("NOT_FOUND", "This account does not exist any more.", 404);
  if (!active && (target.id === caller.id || isAdminAccount(target.email ?? ""))) {
    throw new ApiError("IS_ADMIN", "An admin account cannot be deactivated.");
  }

  const result = active ? await auth().unbanUser({ userId: target.id }) : await auth().banUser({ userId: target.id });
  if (result.error) throw new Error(`${active ? "activate" : "deactivate"} user: ${result.error.message}`);
  // Either way the matter is settled: a later request starts fresh.
  must(await adminDb().from("activation_requests").delete().eq("user_id", target.id).select("user_id"), "clear activation request");
  console.info(`admin: ${caller.id} ${active ? "activated" : "deactivated"} ${target.id}`);
  return { ok: true, active };
}

/*
  Records that a deactivated person wants their account back. Anyone can call this, so it proves
  who is asking first: the auth server answers BANNED_USER only after the right password. Every
  other case gets one answer, so it tells a stranger nothing about an account.
*/
export async function requestActivation(rawEmail: unknown, password: unknown) {
  const refused = new ApiError("NOT_DEACTIVATED", "We could not send this request. Sign in again to check your account.", 403);
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (!email || email.length > 256 || typeof password !== "string" || !password) throw refused;

  // Look first: a password is only tried for a deactivated account, so this never opens a session.
  const { data, error } = await auth().listUsers({ limit: 100, search: { field: "email", value: email } });
  if (error) throw new Error(`find user: ${error.message}`);
  const user = data.users.find((u) => u.email?.toLowerCase() === email);
  if (!user || user.banned !== true) throw refused;

  const answer = await fetch(`${env.backendUrl}/auth/sign-in/email`, {
    method: "POST",
    headers: { apikey: env.publishableKey, "content-type": "application/json", origin: new URL(env.backendUrl).origin },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });
  const { code } = (await answer.json().catch(() => ({}))) as { code?: string };
  if (answer.status === 429) throw new ApiError("RATE_LIMIT", "Too many attempts. Wait a minute, then try again.", 429);
  if (code !== "BANNED_USER") throw refused;

  // Asking twice keeps the first request.
  const saved = await adminDb()
    .from("activation_requests")
    .upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
  if (saved.error) throw new Error(`save activation request: ${saved.error.message}`);
  return { ok: true };
}
