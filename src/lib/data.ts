"use client";

/*
  Browser data helpers.
  - Reads of the user's own rehearsals, sessions and feedback go straight to the Amplify Gen 3
    Data API (src/lib/backend.ts); row level security returns only their rows.
  - Everything that changes data, or needs a role check, goes through the app's API routes
    (src/app/api), which check the session and use the service_role client.
*/

import type { PanelMember, VoiceId } from "./panel";

export type Plan = {
  personaName: string;
  personaRole: string;
  personaPrompt: string;
  openingLine: string;
  hardQuestions: string[];
  deckSummary: string;
  keyMessages: string[];
  /** The lead persona's voice; missing on plans made before voices existed. */
  voice?: VoiceId;
  /** The other people in the room (src/lib/panel.ts). Empty or missing for one-to-one. */
  panel?: PanelMember[];
};

export type FeedbackResult = {
  readiness: number;
  summary: string;
  coverage: { message: string; landed: boolean; note: string }[];
  answers: { question: string; score: number; note: string }[];
  deliveryScore: number;
  timingScore: number;
  structureNote: string;
  fixes: { title: string; detail: string }[];
  betterAnswer: { question: string; answer: string };
  metrics: {
    wordsPerMinute: number;
    fillersPerMinute: number;
    userSpeakingSec: number;
    talkShare: number;
    longestTurnSec: number;
  };
};

export type TeamInfo = {
  team: { id: string; name: string } | null;
  role?: "OWNER" | "MEMBER";
  membershipId?: string;
  members?: { id: string; userId: string; email: string; displayName?: string; role: string; joinedAt: string }[];
  invites?: { id: string; createdAt: string; expiresAt: string }[];
};

type ApiError = { error?: { code: string; message: string } };

/** Calls one of the app's API routes. Throws the route's own message on an error. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined ? undefined : { "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
    });
  } catch {
    throw new Error("We cannot reach the server. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as T & ApiError;
  if (data.error) throw new Error(data.error.message);
  if (!res.ok) throw new Error(res.status === 502 || res.status === 504 ? "This is taking longer than usual." : "Something went wrong. Try again.");
  return data;
}

/** Waits `ms` milliseconds. */
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function parsePlan(value: unknown): Plan | null {
  if (!value) return null;
  return (typeof value === "string" ? JSON.parse(value) : value) as Plan;
}

/** Feedback result arrives as JSON (jsonb). */
export function parseResult(value: unknown): FeedbackResult | null {
  if (!value) return null;
  return (typeof value === "string" ? JSON.parse(value) : value) as FeedbackResult;
}

/* localStorage, not sessionStorage: the email verification link can open in a new tab. */
export const INVITE_TOKEN_KEY = "grwu:invite-token";

export function pendingInvite(): string | null {
  try {
    return localStorage.getItem(INVITE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function clearPendingInvite() {
  try {
    localStorage.removeItem(INVITE_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export { TYPE_LABEL } from "./labels";

/* ---------- Rows read through the Data API (snake_case columns, camelCase in the app) ---------- */

export const REHEARSAL_COLS =
  "id, teamId:team_id, userId:user_id, title, type, audienceRole:audience_role, concern, goal, keyMessages:key_messages, difficulty, timeSlotMin:time_slot_min, deckKey:deck_key, planStatus:plan_status, plan, sharedWithTeam:shared_with_team, sourceId:source_id, createdAt:created_at, updatedAt:updated_at";
export const SESSION_COLS =
  "id, rehearsalId:rehearsal_id, teamId:team_id, userId:user_id, status, startedAt:started_at, endedAt:ended_at, durationSec:duration_sec, createdAt:created_at";
export const FEEDBACK_COLS =
  "id, sessionId:session_id, rehearsalId:rehearsal_id, userId:user_id, readiness, result, sharedWithOwner:shared_with_owner, createdAt:created_at";

export type Rehearsal = {
  id: string;
  teamId: string;
  userId: string;
  title: string;
  type: "PRESENTATION" | "CUSTOMER_CALL" | "CLIENT_DRY_RUN";
  audienceRole: string;
  concern: string | null;
  goal: string | null;
  keyMessages: string[];
  difficulty: number;
  timeSlotMin: number;
  deckKey: string | null;
  planStatus: "DRAFT" | "PLANNING" | "READY" | "FAILED";
  plan: Plan | null;
  /** The owner shared this brief with their team. */
  sharedWithTeam: boolean;
  /** Set on a copy of a teammate's shared rehearsal. */
  sourceId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Session = {
  id: string;
  rehearsalId: string;
  teamId: string;
  userId: string;
  status: "LIVE" | "ANALYZING" | "DONE" | "FAILED";
  startedAt: string;
  endedAt: string | null;
  durationSec: number | null;
  createdAt: string;
};

export type Feedback = {
  id: string;
  sessionId: string;
  rehearsalId: string;
  userId: string;
  readiness: number;
  result: FeedbackResult;
  sharedWithOwner: boolean;
  createdAt: string;
};
