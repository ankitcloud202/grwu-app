import "server-only";
import type { Caller } from "./auth";
import { adminDb, must } from "./db";
import { ensureMembership } from "./team";
import { sharedInTeam } from "./shared";
import type { TeamShared } from "@/lib/shared";

export type DashboardRehearsal = {
  id: string;
  title: string;
  type: string;
  audienceRole: string;
  planStatus: string;
  createdAt: string;
  /** The latest readiness score, or null before the first run. */
  readiness: number | null;
};

export type DashboardMember = {
  userId: string;
  name: string;
  sessions30d: number;
  lastSessionAt: string | null;
  /** Scores the member chose to share with the owner, oldest first. */
  shared: { sessionId: string; readiness: number }[];
};

export type Dashboard = {
  firstName: string;
  team: { name: string; role: "OWNER" | "MEMBER" };
  rehearsals: DashboardRehearsal[];
  /** Team activity for the last 30 days. Owners only; null for members. */
  activity: DashboardMember[] | null;
  /** Rehearsals shared in the team, with how many people practised each one. */
  shared: TeamShared;
};

/*
  Everything the dashboard shows, read on the server in one go. The queries run in parallel next
  to the database (us-east-1), so the browser makes no round trips of its own: from far away each
  one takes most of a second. The service_role client skips row level security, so every query
  filters by the caller's own id or team.
*/
export async function dashboard(caller: Caller): Promise<Dashboard> {
  const m = await ensureMembership(caller);
  const db = adminDb();
  const owner = m.role === "OWNER";
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const none = Promise.resolve({ data: [], error: null });

  const [team, rehearsals, scores, members, sessions, shared, teamShared] = await Promise.all([
    db.from("teams").select("name").eq("id", m.team_id).maybeSingle(),
    db
      .from("rehearsals")
      .select("id, title, type, audience_role, plan_status, created_at")
      .eq("user_id", caller.id)
      .order("created_at", { ascending: false }),
    db
      .from("feedback")
      .select("rehearsal_id, readiness, created_at")
      .eq("user_id", caller.id)
      .order("created_at", { ascending: false }),
    owner ? db.from("memberships").select("user_id, email, display_name, created_at").eq("team_id", m.team_id).order("created_at") : none,
    owner ? db.from("sessions").select("user_id, started_at").eq("team_id", m.team_id).gte("started_at", since) : none,
    owner
      ? db
          .from("feedback")
          .select("user_id, session_id, readiness, created_at")
          .eq("team_id", m.team_id)
          .eq("shared_with_owner", true)
          .order("created_at")
      : none,
    sharedInTeam(m.team_id, caller.id),
  ]);

  // The newest score for each rehearsal (the list is newest first).
  const latest = new Map<string, number>();
  for (const f of must(scores, "feedback") as { rehearsal_id: string; readiness: number }[]) {
    if (!latest.has(f.rehearsal_id)) latest.set(f.rehearsal_id, f.readiness);
  }

  let activity: DashboardMember[] | null = null;
  if (owner) {
    const runs = must(sessions, "sessions") as { user_id: string; started_at: string }[];
    const sharedRows = must(shared, "shared feedback") as { user_id: string; session_id: string; readiness: number }[];
    activity = (must(members, "members") as { user_id: string; email: string; display_name: string | null }[]).map((x) => {
      const mine = runs.filter((s) => s.user_id === x.user_id).map((s) => s.started_at);
      return {
        userId: x.user_id,
        name: x.display_name || x.email,
        sessions30d: mine.length,
        lastSessionAt: mine.sort().at(-1) ?? null,
        shared: sharedRows.filter((f) => f.user_id === x.user_id).map((f) => ({ sessionId: f.session_id, readiness: f.readiness })),
      };
    });
  }

  return {
    firstName: caller.name.trim().split(/\s+/)[0] ?? "",
    team: { name: (must(team, "team") as { name: string } | null)?.name ?? "My team", role: m.role },
    rehearsals: (
      must(rehearsals, "rehearsals") as {
        id: string;
        title: string;
        type: string;
        audience_role: string;
        plan_status: string;
        created_at: string;
      }[]
    ).map((r) => ({
      id: r.id,
      title: r.title,
      type: r.type,
      audienceRole: r.audience_role,
      planStatus: r.plan_status,
      createdAt: r.created_at,
      readiness: latest.get(r.id) ?? null,
    })),
    activity,
    shared: teamShared,
  };
}
