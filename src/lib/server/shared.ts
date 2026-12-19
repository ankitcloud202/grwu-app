import "server-only";
import type { Caller } from "./auth";
import { adminDb, must } from "./db";
import { ApiError } from "./http";
import { ownRehearsal, type Plan, type RehearsalRow } from "./rehearsals";
import { ensureMembership, membershipOf } from "./team";
import type { SharedRehearsal, TeamShared } from "@/lib/shared";

/*
  Shared rehearsals. A member shares a ready rehearsal with their team. A teammate who wants to
  practise it gets their own copy of the brief and plan, so their runs and scores stay theirs.
  The team sees how many people practised, never anyone's score.

  All of this uses the service_role client, so each function checks the team first.
*/

type SharedRow = Pick<RehearsalRow, "id" | "user_id" | "title" | "type" | "audience_role" | "time_slot_min" | "plan"> & {
  shared_at: string | null;
};

/** Turns sharing on or off for the caller's own rehearsal. */
export async function setShared(caller: Caller, id: string, shared: unknown) {
  const r = (await ownRehearsal(caller, id)) as RehearsalRow & { source_id: string | null };
  const on = shared === true;
  if (on && r.source_id) {
    throw new ApiError("IS_COPY", "This rehearsal came from a teammate. Only the person who made it can share it.");
  }
  if (on && r.plan_status !== "READY") {
    throw new ApiError("NOT_READY", "Wait until the audience is ready, then share it.");
  }
  must(
    await adminDb()
      .from("rehearsals")
      .update({ shared_with_team: on, shared_at: on ? new Date().toISOString() : null })
      .eq("id", r.id)
      .select("id"),
    "share rehearsal",
  );
  return { ok: true, shared: on };
}

/** The rehearsals shared in a team, newest first. `teamId` must be the caller's own team. */
export async function sharedInTeam(teamId: string, callerId: string): Promise<TeamShared> {
  const db = adminDb();
  const [memberRows, sharedRows] = await Promise.all([
    db.from("memberships").select("user_id, email, display_name").eq("team_id", teamId),
    db
      .from("rehearsals")
      .select("id, user_id, title, type, audience_role, time_slot_min, plan, shared_at")
      .eq("team_id", teamId)
      .eq("shared_with_team", true)
      .eq("plan_status", "READY")
      .order("shared_at", { ascending: false })
      .limit(50),
  ]);
  const members = must(memberRows, "members") as { user_id: string; email: string; display_name: string | null }[];
  const nameOf = new Map(members.map((x) => [x.user_id, x.display_name || x.email]));
  // Someone who left the team keeps their rehearsals; they no longer show here.
  const shared = (must(sharedRows, "shared rehearsals") as SharedRow[]).filter((r) => nameOf.has(r.user_id));
  if (shared.length === 0) return { teamSize: members.length, items: [] };

  const ids = shared.map((r) => r.id);
  const copies = must(
    await db.from("rehearsals").select("id, source_id, user_id").in("source_id", ids),
    "copies",
  ) as { id: string; source_id: string; user_id: string }[];
  // A run on the original or on a copy counts for the shared rehearsal.
  const sourceOf = new Map<string, string>([...ids.map((id) => [id, id] as const), ...copies.map((c) => [c.id, c.source_id] as const)]);
  const runs = must(
    await db.from("sessions").select("rehearsal_id, user_id").in("rehearsal_id", [...sourceOf.keys()]).eq("status", "DONE"),
    "runs",
  ) as { rehearsal_id: string; user_id: string }[];

  const practised = new Map<string, Set<string>>();
  for (const s of runs) {
    const source = sourceOf.get(s.rehearsal_id);
    if (!source || !nameOf.has(s.user_id)) continue;
    if (!practised.has(source)) practised.set(source, new Set());
    practised.get(source)!.add(s.user_id);
  }

  const items: SharedRehearsal[] = shared.map((r) => {
    const mine = r.user_id === callerId;
    const who = practised.get(r.id) ?? new Set<string>();
    const plan = r.plan as Plan | null;
    return {
      id: r.id,
      title: r.title,
      type: r.type,
      audienceRole: r.audience_role,
      timeSlotMin: r.time_slot_min,
      people: 1 + (plan?.panel?.length ?? 0),
      sharedBy: nameOf.get(r.user_id) ?? "A teammate",
      sharedAt: r.shared_at ?? "",
      mine,
      myRehearsalId: mine ? r.id : (copies.find((c) => c.source_id === r.id && c.user_id === callerId)?.id ?? null),
      practised: who.size,
      youPractised: who.has(callerId),
    };
  });
  return { teamSize: members.length, items };
}

export async function teamShared(caller: Caller): Promise<TeamShared> {
  const m = await ensureMembership(caller);
  return sharedInTeam(m.team_id, caller.id);
}

/*
  Gives the caller their own rehearsal for a shared brief and returns its id. The author gets
  the original. Anyone else gets one copy (the unique index on source_id + user_id keeps it to one,
  also when two requests arrive together). The deck file is not copied: the plan already holds
  what the audience knows about it.
*/
export async function practiseShared(caller: Caller, id: string) {
  const m = await ensureMembership(caller);
  const db = adminDb();
  const notFound = new ApiError("NOT_FOUND", "This rehearsal is not shared with your team any more.", 404);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound;

  const src = must(await db.from("rehearsals").select("*").eq("id", id).maybeSingle(), "shared rehearsal") as
    | (RehearsalRow & { shared_with_team: boolean })
    | null;
  if (!src || !src.shared_with_team || src.team_id !== m.team_id || src.plan_status !== "READY") throw notFound;
  if (src.user_id === caller.id) return { id: src.id };
  // The author must still be in this team.
  if ((await membershipOf(src.user_id))?.team_id !== m.team_id) throw notFound;

  const mine = async () =>
    must(
      await db.from("rehearsals").select("id").eq("source_id", src.id).eq("user_id", caller.id).maybeSingle(),
      "my copy",
    ) as { id: string } | null;

  const existing = await mine();
  if (existing) return { id: existing.id };

  const created = await db
    .from("rehearsals")
    .insert({
      team_id: m.team_id,
      user_id: caller.id,
      source_id: src.id,
      title: src.title,
      type: src.type,
      audience_role: src.audience_role,
      concern: src.concern,
      goal: src.goal,
      key_messages: src.key_messages,
      difficulty: src.difficulty,
      time_slot_min: src.time_slot_min,
      plan_status: "READY",
      plan: src.plan,
    })
    .select("id")
    .single();
  if (!created.error) return { id: (created.data as { id: string }).id };

  // A second request made the copy first.
  const winner = await mine();
  if (!winner) throw new Error(`copy rehearsal: ${created.error.message}`);
  return { id: winner.id };
}
