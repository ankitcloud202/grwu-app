import "server-only";
import type { Caller } from "./auth";
import { adminDb, must } from "./db";
import { ApiError } from "./http";
import { claudeJson } from "./claude";
import { env } from "./env";
import { presignedAgentUrl, URL_TTL_SECONDS } from "./agent";
import { ownRehearsal, type Plan } from "./rehearsals";
import { readJson, writeJson } from "./s3";
import { countFillers, countWords } from "@/lib/coach";

/* Pilot limits for each person. They also cap what one account can spend on Bedrock. */
const SESSIONS_PER_DAY = 5;
const SESSIONS_PER_MONTH = 80;
/*
  A call lasts 30 minutes at most (MAX_SESSION_SEC on the agent), and scoring takes about a
  minute. A session still open long after that will never finish: the browser closed before the
  call started, or the scoring was cut off. It is marked FAILED so the page can say so.
*/
const STALE_LIVE_MS = 45 * 60 * 1000;
const STALE_ANALYZING_MS = 60 * 60 * 1000;

type SessionRow = {
  id: string;
  rehearsal_id: string;
  team_id: string;
  user_id: string;
  status: "LIVE" | "ANALYZING" | "DONE" | "FAILED";
  started_at: string;
};

/** What the voice agent writes to transcripts/{sessionId}.json. */
type Transcript = {
  sessionId: string;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  endReason?: string;
  /** Who played the audience (a panel has several people). Older transcripts have none. */
  audience?: { id: string; name: string; role: string }[];
  /** speaker and name: which audience member said a persona line (panel rehearsals). */
  turns: { role: "user" | "persona"; text: string; startSec: number; endSec: number; speaker?: string; name?: string }[];
};

/*
  Starts a live rehearsal: checks the daily and monthly limits, makes the Session row, writes the brief the
  agent reads (briefs/{id}.json), and returns a short-lived presigned WebSocket URL.
*/
export async function startSession(caller: Caller, rehearsalId: string) {
  if (!env.agentRuntimeArn) throw new ApiError("NOT_READY", "The voice agent is not deployed yet.", 503);
  const r = await ownRehearsal(caller, rehearsalId);
  if (r.plan_status !== "READY" || !r.plan) throw new ApiError("NO_PLAN", "Make the rehearsal plan first.");

  const db = adminDb();
  // Both limits count the sessions this person started, by the UTC day and the UTC calendar month.
  const now = new Date();
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const startedSince = (since: Date) =>
    db.from("sessions").select("id", { count: "exact", head: true }).eq("user_id", caller.id).gte("started_at", since.toISOString());
  const [today, month] = await Promise.all([startedSince(startOfDay), startedSince(startOfMonth)]);
  // If a count cannot be read, refuse: never start a paid call without the check.
  if (today.error || month.error) throw new Error(`session limits: ${(today.error ?? month.error)?.message}`);
  if ((today.count ?? 0) >= SESSIONS_PER_DAY) {
    throw new ApiError("DAILY_LIMIT", `You can run ${SESSIONS_PER_DAY} rehearsals a day during the pilot. Come back tomorrow.`, 429);
  }
  if ((month.count ?? 0) >= SESSIONS_PER_MONTH) {
    throw new ApiError("MONTHLY_LIMIT", `You can run ${SESSIONS_PER_MONTH} rehearsals a month during the pilot. The count starts again next month.`, 429);
  }

  const session = must(
    await db
      .from("sessions")
      .insert({ rehearsal_id: r.id, team_id: r.team_id, user_id: caller.id, status: "LIVE" })
      .select("id, started_at")
      .single(),
    "create session",
  ) as { id: string; started_at: string };

  await writeJson(`briefs/${session.id}.json`, {
    sessionId: session.id,
    createdAt: session.started_at,
    rehearsal: {
      title: r.title,
      type: r.type,
      timeSlotMin: r.time_slot_min,
      difficulty: r.difficulty,
    },
    plan: r.plan,
  });

  const url = await presignedAgentUrl(session.id);
  return { sessionId: session.id, url, expiresInSec: URL_TTL_SECONDS };
}

/* ---------- Feedback: Claude scores the transcript against the user's brief ---------- */

/* Pace and fillers we can measure from the transcript; Claude does the judgement parts. */
function deliveryMetrics(t: Transcript) {
  const userTurns = t.turns.filter((x) => x.role === "user");
  const words = userTurns.reduce((n, x) => n + countWords(x.text), 0);
  const speakingSec = userTurns.reduce((n, x) => n + Math.max(0, x.endSec - x.startSec), 0);
  const minutes = Math.max(speakingSec / 60, 1 / 60);
  const fillers = userTurns.reduce((n, x) => n + countFillers(x.text), 0);
  const longestTurnSec = userTurns.reduce((m, x) => Math.max(m, x.endSec - x.startSec), 0);
  return {
    wordsPerMinute: Math.round(words / minutes),
    fillersPerMinute: Math.round((fillers / minutes) * 10) / 10,
    userSpeakingSec: Math.round(speakingSec),
    talkShare: t.durationSec ? Math.round((speakingSec / t.durationSec) * 100) : 0,
    longestTurnSec: Math.round(longestTurnSec),
  };
}

type Judgement = {
  readiness: number;
  coverage: { message: string; landed: boolean; note: string }[];
  answers: { question: string; score: number; note: string }[];
  deliveryScore: number;
  timingScore: number;
  structureNote: string;
  fixes: { title: string; detail: string }[];
  betterAnswer: { question: string; answer: string };
  summary: string;
};

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["readiness", "coverage", "answers", "deliveryScore", "timingScore", "structureNote", "fixes", "betterAnswer", "summary"],
  properties: {
    readiness: { type: "integer", description: "0-100: how ready the user is for this exact meeting." },
    coverage: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["message", "landed", "note"],
        properties: { message: { type: "string" }, landed: { type: "boolean" }, note: { type: "string" } },
      },
    },
    answers: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "score", "note"],
        properties: { question: { type: "string" }, score: { type: "integer", description: "0-100" }, note: { type: "string" } },
      },
    },
    deliveryScore: { type: "integer", description: "0-100, from pace, fillers and clarity of sentences." },
    timingScore: { type: "integer", description: "0-100, use of the time slot." },
    structureNote: { type: "string" },
    fixes: {
      type: "array",
      description: "Exactly 3, highest impact first.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "detail"],
        properties: { title: { type: "string" }, detail: { type: "string" } },
      },
    },
    betterAnswer: {
      type: "object",
      additionalProperties: false,
      required: ["question", "answer"],
      properties: { question: { type: "string" }, answer: { type: "string" } },
    },
    summary: { type: "string", description: "Two calm sentences for the user." },
  },
};

const SYSTEM = `You are GRWU's rehearsal coach. You score one rehearsal against the user's own brief.
Be a calm coach, never a judge. Be specific: quote the user's words when you point at something.
Readiness weights: message coverage 30%, answers to hard questions 30%, delivery 20%, timing 20%.
The three fixes must be the changes with the biggest effect on the real meeting.
The better answer rewrites the user's weakest answer in their own voice, ready to say out loud.
The transcript comes from speech recognition: ignore small recognition errors and never judge accent.`;

/*
  Scores a finished session. The browser calls this when the agent says the call ended, and the
  feedback page calls it again if a result is still missing, so it must be safe to repeat:
  only the call that moves the session from LIVE to ANALYZING does the work.
  A request is cut off at 60 seconds, but the work goes on and saves its result; the browser
  polls the session status.
*/
export async function finishSession(caller: Caller, sessionId: string) {
  const db = adminDb();
  const session = must(
    await db.from("sessions").select("*").eq("id", sessionId).maybeSingle(),
    "session",
  ) as SessionRow | null;
  if (!session || session.user_id !== caller.id) throw new ApiError("NOT_FOUND", "Session not found.", 404);
  const age = Date.now() - new Date(session.started_at).getTime();
  const giveUp = async (from: "LIVE" | "ANALYZING") => {
    // Only if it is still in that state: a result that arrives at this moment wins.
    must(await db.from("sessions").update({ status: "FAILED" }).eq("id", sessionId).eq("status", from).select("id"), "close stale session");
    return { status: "FAILED" };
  };
  if (session.status === "ANALYZING" && age > STALE_ANALYZING_MS) return giveUp("ANALYZING");
  if (session.status !== "LIVE") return { status: session.status };

  const key = `transcripts/${sessionId}.json`;
  const transcript = await readJson<Transcript>(key);
  if (!transcript) return age > STALE_LIVE_MS ? giveUp("LIVE") : { status: "LIVE", waiting: true };

  // Claim the work. Two calls at the same time: only one sees the LIVE row change.
  const claimed = must(
    await db
      .from("sessions")
      .update({
        status: "ANALYZING",
        transcript_key: key,
        ended_at: transcript.endedAt,
        duration_sec: transcript.durationSec,
      })
      .eq("id", sessionId)
      .eq("status", "LIVE")
      .select("id"),
    "claim session",
  ) as unknown[];
  if (claimed.length === 0) return { status: "ANALYZING" };

  try {
    const r = await ownRehearsal(caller, session.rehearsal_id);
    const plan = (r.plan ?? {}) as Partial<Plan>;
    const metrics = deliveryMetrics(transcript);
    const lines = transcript.turns
      .map(
        (t) =>
          `[${Math.floor(t.startSec / 60)}:${String(Math.floor(t.startSec % 60)).padStart(2, "0")}] ${t.role === "user" ? "USER" : t.name ? `PERSONA (${t.name})` : "PERSONA"}: ${t.text}`,
      )
      .join("\n");

    const judgement = await claudeJson<Judgement>({
      system: SYSTEM,
      user: [
        `<brief>\nTitle: ${r.title}\nAudience: ${r.audience_role}\nGoal: ${r.goal ?? ""}\nTime slot: ${r.time_slot_min} min\nKey messages:\n- ${(plan.keyMessages ?? r.key_messages ?? []).join("\n- ")}\n</brief>`,
        `<hard_questions>\n- ${(plan.hardQuestions ?? []).join("\n- ")}\n</hard_questions>`,
        `<measured_delivery>\n${JSON.stringify({ ...metrics, durationSec: transcript.durationSec })}\n</measured_delivery>`,
        `<transcript>\n${lines || "(The user did not speak.)"}\n</transcript>`,
        "Score this rehearsal.",
      ].join("\n\n"),
      schema: SCHEMA,
      effort: "low",
      maxTokens: 8000,
    });

    const readiness = Math.max(0, Math.min(100, Math.round(judgement.readiness)));
    must(
      await db
        .from("feedback")
        .insert({
          session_id: sessionId,
          rehearsal_id: session.rehearsal_id,
          team_id: session.team_id,
          user_id: session.user_id,
          readiness,
          result: { ...judgement, readiness, fixes: judgement.fixes.slice(0, 3), metrics },
        })
        .select("id"),
      "save feedback",
    );
    must(await db.from("sessions").update({ status: "DONE" }).eq("id", sessionId).select("id"), "session done");
    return { status: "DONE" };
  } catch (err) {
    console.error("feedback failed", sessionId, err);
    await db.from("sessions").update({ status: "FAILED" }).eq("id", sessionId);
    throw new ApiError("FEEDBACK_FAILED", "We could not score this rehearsal.", 502);
  }
}
