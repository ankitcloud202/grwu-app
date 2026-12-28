/*
  Rules for the admin page (/admin). Plain functions with no imports, so they are easy to test
  (tests/admin.test.ts). The server code that uses them is src/lib/server/admin.ts.
*/

/**
 * True only for a listed address that the person has proved is theirs.
 * `list` is ADMIN_EMAILS: addresses with commas between them. With no list, nobody is an admin.
 */
export function isAdminEmail(user: { email: string; emailVerified: boolean }, list: string | undefined): boolean {
  if (user.emailVerified !== true) return false;
  const email = user.email.trim().toLowerCase();
  if (!email) return false;
  return (list ?? "").split(",").some((x) => x.trim().toLowerCase() === email);
}

export type AdminAccount = { id: string; name: string; email: string; emailVerified: boolean; joinedAt: string | null; /** False after an admin deactivates the account. */ active: boolean };
export type AdminRun = { user_id: string; status: string; started_at: string };

export type ActivationRequest = { user_id: string; requested_at: string };

export type AdminUserRow = AdminAccount & {
  /** Every session the person started, also the ones that failed. */
  sessions: number;
  /** Sessions that reached a score. */
  completed: number;
  sessions30d: number;
  lastSessionAt: string | null;
  /** When a deactivated person asked to be activated again. */
  requestedAt: string | null;
};

/** True for an address on the list, verified or not. Such an account cannot be deactivated. */
export const isListed = (email: string, list: string | undefined) => isAdminEmail({ email, emailVerified: true }, list);

/** One row for each account with its session counts, open activation requests first, then most sessions, then newest account. */
export function countSessions(
  accounts: AdminAccount[],
  runs: AdminRun[],
  now: Date,
  requests: ActivationRequest[] = [],
): AdminUserRow[] {
  const asked = new Map(requests.map((r) => [r.user_id, r.requested_at]));
  const since = now.getTime() - 30 * 24 * 3600 * 1000;
  const rows = new Map<string, AdminUserRow>(
    accounts.map((a) => [
      a.id,
      { ...a, sessions: 0, completed: 0, sessions30d: 0, lastSessionAt: null, requestedAt: a.active ? null : (asked.get(a.id) ?? null) },
    ]),
  );
  for (const run of runs) {
    const row = rows.get(run.user_id);
    if (!row) continue;
    const at = Date.parse(run.started_at);
    row.sessions += 1;
    if (run.status === "DONE") row.completed += 1;
    if (at >= since) row.sessions30d += 1;
    if (!row.lastSessionAt || at > Date.parse(row.lastSessionAt)) row.lastSessionAt = run.started_at;
  }
  return [...rows.values()].sort(
    (a, b) =>
      Number(b.requestedAt !== null) - Number(a.requestedAt !== null) ||
      b.sessions - a.sessions ||
      (b.joinedAt ?? "").localeCompare(a.joinedAt ?? ""),
  );
}
