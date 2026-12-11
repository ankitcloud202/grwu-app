import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Caller } from "./auth";
import { adminDb, must } from "./db";
import { ApiError } from "./http";

/*
  Team operations. Teams, memberships and invites are only changed here, with the
  service_role client, after the caller's role is checked.
*/

const MAX_MEMBERS = 25;
const INVITE_DAYS = 7;
const MAX_INVITES_PER_DAY = 50;

type Membership = {
  id: string;
  team_id: string;
  user_id: string;
  email: string;
  display_name: string | null;
  role: "OWNER" | "MEMBER";
  created_at: string;
};
type Invite = {
  id: string;
  team_id: string;
  status: "PENDING" | "USED" | "REVOKED";
  expires_at: string;
  created_at: string;
};

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";
const isLive = (i: Invite) => i.status === "PENDING" && new Date(i.expires_at) > new Date();

export async function membershipOf(userId: string): Promise<Membership | null> {
  return must(
    await adminDb().from("memberships").select("*").eq("user_id", userId).maybeSingle(),
    "membership",
  ) as Membership | null;
}

async function teamMembers(teamId: string): Promise<Membership[]> {
  return must(
    await adminDb().from("memberships").select("*").eq("team_id", teamId).order("created_at"),
    "members",
  ) as Membership[];
}

async function teamInvites(teamId: string): Promise<Invite[]> {
  return must(
    await adminDb().from("invites").select("id, team_id, status, expires_at, created_at").eq("team_id", teamId),
    "invites",
  ) as Invite[];
}

async function requireOwner(caller: Caller) {
  // A new user gets their personal team on first use (Gen 3 has no sign-up trigger).
  const m = await ensureMembership(caller);
  if (m.role !== "OWNER") throw new ApiError("NOT_OWNER", "Only the team owner can do this.", 403);
  return m;
}

/*
  Every person belongs to one team. The first time a signed-in user has none, they get a
  personal team. The unique user_id on memberships makes two calls at the same time safe:
  the second insert fails and we read what the first one made.
*/
export async function ensureMembership(caller: Caller): Promise<Membership> {
  const existing = await membershipOf(caller.id);
  if (existing) return existing;

  const db = adminDb();
  const name = caller.name ? `${firstName(caller.name)}'s team` : "My team";
  const team = must(
    await db.from("teams").insert({ name, owner_id: caller.id }).select("id").single(),
    "create team",
  ) as { id: string };
  const created = await db
    .from("memberships")
    .insert({
      team_id: team.id,
      user_id: caller.id,
      email: caller.email,
      display_name: caller.name || null,
      role: "OWNER",
    })
    .select("*")
    .single();
  if (!created.error) return created.data as Membership;

  // Lost the race: remove the spare team and use the membership that won.
  await db.from("teams").delete().eq("id", team.id);
  const winner = await membershipOf(caller.id);
  if (!winner) throw new Error(`Could not create a team: ${created.error.message}`);
  return winner;
}

export async function myTeam(caller: Caller) {
  const m = await ensureMembership(caller);
  const team = must(
    await adminDb().from("teams").select("id, name").eq("id", m.team_id).maybeSingle(),
    "team",
  ) as { id: string; name: string } | null;
  const members = await teamMembers(m.team_id);
  const result: Record<string, unknown> = {
    team,
    role: m.role,
    membershipId: m.id,
    members: members.map((x) => ({
      id: x.id,
      userId: x.user_id,
      email: x.email,
      displayName: x.display_name ?? undefined,
      role: x.role,
      joinedAt: x.created_at,
    })),
  };
  if (m.role === "OWNER") {
    result.invites = (await teamInvites(m.team_id))
      .filter(isLive)
      .map((i) => ({ id: i.id, createdAt: i.created_at, expiresAt: i.expires_at }));
  }
  return result;
}

export async function renameTeam(caller: Caller, rawName: unknown) {
  const name = String(rawName ?? "").trim();
  if (!name || name.length > 80) throw new ApiError("BAD_NAME", "Use a team name of 1 to 80 characters.");
  const m = await requireOwner(caller);
  must(await adminDb().from("teams").update({ name }).eq("id", m.team_id).select("id"), "rename team");
  return { ok: true, name };
}

export async function createInvite(caller: Caller) {
  const m = await requireOwner(caller);
  const members = await teamMembers(m.team_id);
  const invites = await teamInvites(m.team_id);
  if (members.length + invites.filter(isLive).length >= MAX_MEMBERS) {
    throw new ApiError("TEAM_FULL", `A pilot team can have up to ${MAX_MEMBERS} people.`);
  }
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  if (invites.filter((i) => new Date(i.created_at).getTime() > dayAgo).length >= MAX_INVITES_PER_DAY) {
    throw new ApiError("RATE_LIMIT", "Too many invites today. Try again tomorrow.", 429);
  }

  // Only the hash is stored. The plain token exists in this response and the link only.
  const token = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 3600 * 1000).toISOString();
  const row = must(
    await adminDb()
      .from("invites")
      .insert({ team_id: m.team_id, token_hash: hash(token), created_by: caller.id, expires_at: expiresAt })
      .select("id")
      .single(),
    "create invite",
  ) as { id: string };
  return { id: row.id, token, expiresAt };
}

export async function revokeInvite(caller: Caller, inviteId: unknown) {
  const m = await requireOwner(caller);
  const rows = must(
    await adminDb()
      .from("invites")
      .update({ status: "REVOKED" })
      .eq("id", String(inviteId ?? ""))
      .eq("team_id", m.team_id)
      .select("id"),
    "revoke invite",
  ) as unknown[];
  if (rows.length === 0) throw new ApiError("NOT_FOUND", "Invite not found.", 404);
  return { ok: true };
}

export async function removeMember(caller: Caller, membershipId: unknown) {
  const m = await requireOwner(caller);
  const target = must(
    await adminDb().from("memberships").select("*").eq("id", String(membershipId ?? "")).maybeSingle(),
    "member",
  ) as Membership | null;
  if (!target || target.team_id !== m.team_id) throw new ApiError("NOT_FOUND", "Member not found.", 404);
  if (target.role === "OWNER") throw new ApiError("IS_OWNER", "The owner cannot be removed.");
  must(await adminDb().from("memberships").delete().eq("id", target.id).select("id"), "remove member");
  return { ok: true };
}

async function validInvite(token: string) {
  if (!token) return null;
  const invite = must(
    await adminDb()
      .from("invites")
      .select("id, team_id, status, expires_at, created_at")
      .eq("token_hash", hash(token))
      .maybeSingle(),
    "invite",
  ) as Invite | null;
  return invite && isLive(invite) ? invite : null;
}

/** Public: the team name behind an invite link, so the join page can greet the visitor. */
export async function inviteInfo(token: unknown) {
  const invite = await validInvite(String(token ?? ""));
  if (!invite) return { valid: false };
  const team = must(
    await adminDb().from("teams").select("name").eq("id", invite.team_id).maybeSingle(),
    "team",
  ) as { name: string } | null;
  return { valid: true, teamName: team?.name ?? "a team" };
}

/*
  Joins the invited team. A new user may already have a personal team. If that team has only
  them and no rehearsals yet, it is removed so they belong to one team only.
*/
export async function acceptInvite(caller: Caller, token: unknown) {
  const invite = await validInvite(String(token ?? ""));
  if (!invite) throw new ApiError("INVALID", "This invite link is not valid any more. Ask the owner for a new one.");

  const db = adminDb();
  const current = await membershipOf(caller.id);
  if (current?.team_id === invite.team_id) return { ok: true, teamId: invite.team_id };

  if (current) {
    const others = (await teamMembers(current.team_id)).filter((x) => x.user_id !== caller.id);
    const { count } = await db
      .from("rehearsals")
      .select("id", { count: "exact", head: true })
      .eq("user_id", caller.id);
    if (current.role !== "OWNER" || others.length > 0 || (count ?? 0) > 0) {
      throw new ApiError("ALREADY_IN_TEAM", "You are already in a team. One person can be in one team during the pilot.");
    }
    // Deleting the team removes the membership too (on delete cascade).
    must(await db.from("teams").delete().eq("id", current.team_id).select("id"), "leave personal team");
  }

  const members = await teamMembers(invite.team_id);
  if (members.length >= MAX_MEMBERS) throw new ApiError("TEAM_FULL", "This team is full.");

  must(
    await db
      .from("memberships")
      .insert({
        team_id: invite.team_id,
        user_id: caller.id,
        email: caller.email,
        display_name: caller.name || null,
        role: "MEMBER",
      })
      .select("id"),
    "join team",
  );
  must(
    await db.from("invites").update({ status: "USED", used_by: caller.id }).eq("id", invite.id).select("id"),
    "use invite",
  );
  return { ok: true, teamId: invite.team_id };
}

/* Owner view: counts and dates for everyone, details only for results a member shared. */
export async function teamActivity(caller: Caller) {
  const m = await requireOwner(caller);
  const db = adminDb();
  const members = await teamMembers(m.team_id);
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const sessions = must(
    await db.from("sessions").select("user_id, started_at").eq("team_id", m.team_id).gte("started_at", since),
    "sessions",
  ) as { user_id: string; started_at: string }[];
  const shared = must(
    await db
      .from("feedback")
      .select("user_id, session_id, readiness, created_at, result")
      .eq("team_id", m.team_id)
      .eq("shared_with_owner", true),
    "feedback",
  ) as { user_id: string; session_id: string; readiness: number; created_at: string; result: unknown }[];

  return {
    members: members.map((x) => {
      const mine = sessions.filter((s) => s.user_id === x.user_id);
      return {
        userId: x.user_id,
        displayName: x.display_name ?? undefined,
        email: x.email,
        role: x.role,
        sessions30d: mine.length,
        lastSessionAt: mine.map((s) => s.started_at).sort().at(-1) ?? null,
        shared: shared
          .filter((f) => f.user_id === x.user_id)
          .map((f) => ({ sessionId: f.session_id, readiness: f.readiness, createdAt: f.created_at, result: f.result })),
      };
    }),
  };
}
