import "server-only";
import { randomUUID } from "node:crypto";
import type { Caller } from "./auth";
import { adminDb, must } from "./db";
import { ApiError } from "./http";
import { claudeJson } from "./claude";
import { deckText } from "./deck-text";
import { deckUploadUrl, readBytes } from "./s3";
import { ensureMembership } from "./team";

export type Plan = {
  personaName: string;
  personaRole: string;
  personaPrompt: string;
  openingLine: string;
  hardQuestions: string[];
  deckSummary: string;
  keyMessages: string[];
};

export type RehearsalRow = {
  id: string;
  team_id: string;
  user_id: string;
  title: string;
  type: "PRESENTATION" | "CUSTOMER_CALL" | "CLIENT_DRY_RUN";
  audience_role: string;
  concern: string | null;
  goal: string | null;
  key_messages: string[];
  difficulty: number;
  time_slot_min: number;
  deck_key: string | null;
  plan_status: "DRAFT" | "PLANNING" | "READY" | "FAILED";
  plan: Plan | null;
};

const TYPES = ["PRESENTATION", "CUSTOMER_CALL", "CLIENT_DRY_RUN"] as const;
const DECK_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const int = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/** The caller's own rehearsal, or a 404. */
export async function ownRehearsal(caller: Caller, id: string): Promise<RehearsalRow> {
  const r = must(
    await adminDb().from("rehearsals").select("*").eq("id", id).maybeSingle(),
    "rehearsal",
  ) as RehearsalRow | null;
  if (!r || r.user_id !== caller.id) throw new ApiError("NOT_FOUND", "Rehearsal not found.", 404);
  return r;
}

/** A presigned PUT for the deck. Keys sit under the caller's id, so make-plan can check them. */
export async function deckUpload(caller: Caller, fileName: unknown) {
  const name = text(fileName, 200);
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const contentType = DECK_TYPES[ext];
  if (!contentType) throw new ApiError("BAD_DECK", "Use a PDF or PPTX deck.");
  const key = `decks/${caller.id}/${randomUUID()}.${ext}`;
  return { key, contentType, url: await deckUploadUrl(key, contentType) };
}

export async function createRehearsal(caller: Caller, input: Record<string, unknown>) {
  const m = await ensureMembership(caller);
  const type = TYPES.includes(input.type as (typeof TYPES)[number]) ? (input.type as string) : null;
  const title = text(input.title, 200);
  const audienceRole = text(input.audienceRole, 200);
  if (!title || !audienceRole || !type) {
    throw new ApiError("BAD_INPUT", "Add a title, the meeting type and who you are presenting to.");
  }
  const deckKey = input.deckKey ? text(input.deckKey, 300) : null;
  if (deckKey && !deckKey.startsWith(`decks/${caller.id}/`)) {
    throw new ApiError("BAD_DECK", "This deck does not belong to you.");
  }
  const keyMessages = Array.isArray(input.keyMessages)
    ? input.keyMessages.map((x) => text(x, 300)).filter(Boolean).slice(0, 10)
    : [];

  const row = must(
    await adminDb()
      .from("rehearsals")
      .insert({
        team_id: m.team_id,
        user_id: caller.id,
        title,
        type,
        audience_role: audienceRole,
        concern: text(input.concern, 1000) || null,
        goal: text(input.goal, 1000) || null,
        key_messages: keyMessages,
        difficulty: int(input.difficulty, 1, 5, 3),
        time_slot_min: int(input.timeSlotMin, 1, 240, 15),
        deck_key: deckKey,
      })
      .select("id")
      .single(),
    "create rehearsal",
  ) as { id: string };
  return { id: row.id };
}

/* ---------- Plan: Claude writes the persona the voice agent plays ---------- */

const PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["personaName", "personaRole", "personaPrompt", "openingLine", "hardQuestions", "deckSummary", "keyMessages"],
  properties: {
    personaName: { type: "string", description: "A realistic first name for the persona." },
    personaRole: { type: "string", description: "The persona's job title, short." },
    personaPrompt: {
      type: "string",
      description:
        "Second-person system prompt for a voice model playing this persona: who they are, what they care about, how they speak, how hard to push, and rules (stay in character, short spoken replies, ask one question at a time).",
    },
    openingLine: { type: "string", description: "The first thing the persona says when the rehearsal starts." },
    hardQuestions: { type: "array", items: { type: "string" }, description: "Exactly 5 hard, specific questions." },
    deckSummary: { type: "string", description: "Up to 250 words: the deck's argument, key numbers, and weak spots." },
    keyMessages: { type: "array", items: { type: "string" }, description: "The messages the user must land, cleaned up." },
  },
};

const TYPE_LABEL: Record<string, string> = {
  PRESENTATION: "presentation",
  CUSTOMER_CALL: "customer call",
  CLIENT_DRY_RUN: "client dry run",
};

const PLAN_SYSTEM = `You prepare realistic rehearsal partners for GRWU, a voice rehearsal product.
The user will speak with a voice AI that plays one audience member. You write the plan that voice AI follows.
Make the persona believable and specific to the brief. Match the requested difficulty:
1 = friendly and patient, 3 = professional and probing, 5 = sceptical, impatient, interrupts weak answers.
Hard questions must target the real weak spots in the deck and the brief, not generic questions.
Write in plain English. Never invent facts about the user's company beyond what the brief and deck say.`;

/*
  Makes the plan. A request to the app's compute is cut off at 60 seconds, but the work goes on
  and still saves its result, so the browser polls plan_status instead of waiting on this call.
*/
export async function makePlan(caller: Caller, id: string) {
  const r = await ownRehearsal(caller, id);
  if (r.plan_status === "PLANNING") return { ok: true, status: "PLANNING" };
  const db = adminDb();
  must(await db.from("rehearsals").update({ plan_status: "PLANNING", updated_at: new Date().toISOString() }).eq("id", r.id).select("id"), "plan status");

  try {
    if (r.deck_key && !r.deck_key.startsWith(`decks/${caller.id}/`)) throw new Error("This deck does not belong to you.");
    const deck = r.deck_key ? await deckText(await readBytes(r.deck_key), r.deck_key) : "";
    const brief = [
      `Meeting type: ${TYPE_LABEL[r.type] ?? r.type}`,
      `Title: ${r.title}`,
      `Audience role: ${r.audience_role}`,
      r.concern ? `Their main concern: ${r.concern}` : "",
      r.goal ? `User's goal: ${r.goal}` : "",
      r.key_messages.length ? `Key messages:\n- ${r.key_messages.join("\n- ")}` : "",
      `Difficulty: ${r.difficulty} of 5`,
      `Time slot: ${r.time_slot_min} minutes`,
    ]
      .filter(Boolean)
      .join("\n");

    const plan = await claudeJson<Plan>({
      system: PLAN_SYSTEM,
      user: `<brief>\n${brief}\n</brief>\n\n<deck>\n${deck || "No deck uploaded."}\n</deck>\n\nWrite the rehearsal plan.`,
      schema: PLAN_SCHEMA,
      effort: "low",
      maxTokens: 8000,
    });
    plan.hardQuestions = plan.hardQuestions.slice(0, 5);

    must(
      await db.from("rehearsals").update({ plan_status: "READY", plan, updated_at: new Date().toISOString() }).eq("id", r.id).select("id"),
      "save plan",
    );
    return { ok: true, status: "READY", plan };
  } catch (err) {
    console.error("makePlan failed", err);
    await db.from("rehearsals").update({ plan_status: "FAILED", updated_at: new Date().toISOString() }).eq("id", r.id);
    const message = err instanceof Error && err.message.includes("deck") ? err.message : "We could not make the plan. Try again.";
    throw new ApiError("PLAN_FAILED", message, 502);
  }
}
