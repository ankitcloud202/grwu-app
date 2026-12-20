import "server-only";
import { randomUUID } from "node:crypto";
import type { Caller } from "./auth";
import { adminDb, must } from "./db";
import { ApiError } from "./http";
import { claudeJson, ClaudeRefusalError } from "./claude";
import { deckText } from "./deck-text";
import { deckUploadUrl, readBytes } from "./s3";
import { ensureMembership } from "./team";
import { MAX_PANEL, pickVoice, VOICE_IDS, VOICES, type PanelMember, type VoiceId } from "@/lib/panel";

export type Plan = {
  personaName: string;
  personaRole: string;
  personaPrompt: string;
  openingLine: string;
  hardQuestions: string[];
  deckSummary: string;
  keyMessages: string[];
  /** The lead persona's Nova Sonic voice. Plans made before voices existed have none. */
  voice?: VoiceId;
  /** Other people in the room, for a meeting with several people. Empty or missing for one-to-one. */
  panel?: PanelMember[];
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
/* What people can attach: slides, or notes (Word, plain text, Markdown). deck-text.ts reads them all. */
const DECK_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  md: "text/markdown",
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
  if (!contentType) throw new ApiError("BAD_DECK", "Attach a PDF, PPTX, DOCX, TXT or MD file.");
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

/* ---------- Intake: Claude asks what is missing, then writes the brief ---------- */

/*
  The "Prep me" box. The user describes the meeting in their own words. Claude either has
  enough to write the brief, or answers with a few questions about what is missing.
  Like Vercel's json-render, the questions are JSON limited to a small catalogue of controls
  (single choice, multiple choice, short text), so the page renders them as a form and Claude
  can never inject other UI. At most MAX_ROUNDS rounds of questions; then the brief is built
  from the best guess. The page saves the brief itself (POST /api/rehearsals), so it can first
  show it and ask for slides or notes when none are attached.
*/
export const MAX_ROUNDS = 2;
const MAX_QUESTIONS = 3;
const MAX_OPTIONS = 5;

const BRIEF_PROPS = {
  title: { type: "string", description: "A short meeting title, under 60 characters, for example 'Q3 board review'." },
  type: { type: "string", enum: [...TYPES], description: "The kind of meeting." },
  audienceRole: { type: "string", description: "Who is in the room, by role, for example 'Client CFO'." },
  concern: { type: "string", description: "What that person cares about or will push back on, in a few words. Empty string if unknown." },
  goal: { type: "string", description: "What the user needs from the meeting, in one line. Empty string if unknown." },
  keyMessages: {
    type: "array",
    items: { type: "string" },
    description: "Up to 5 points the user wants to land, each one short line, in their words. Empty if unknown.",
  },
};

const INTAKE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ready", "intro", "questions", "brief"],
  properties: {
    ready: { type: "boolean", description: "True when the brief is good enough to rehearse with and no question is needed." },
    intro: { type: "string", description: "When asking: one short, warm line shown above the questions. Empty when ready." },
    questions: {
      type: "array",
      description: "Empty when ready. Otherwise 1 to 3 questions about what is missing, most important first.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "prompt", "kind", "options", "allowOther", "placeholder"],
        properties: {
          id: { type: "string", description: "Short snake_case id, unique in this list." },
          prompt: { type: "string", description: "The question, under 90 characters, plain English." },
          kind: { type: "string", enum: ["single", "multi", "text"] },
          options: {
            type: "array",
            items: { type: "string" },
            description: "For single and multi: 3 to 5 short answers specific to their situation, each under 50 characters. Empty for text.",
          },
          allowOther: { type: "boolean", description: "True for single and multi, so they can type their own answer." },
          placeholder: { type: "string", description: "For text (or the Other box): an example answer, under 60 characters." },
        },
      },
    },
    brief: {
      type: "object",
      additionalProperties: false,
      required: ["title", "type", "audienceRole", "concern", "goal", "keyMessages"],
      properties: BRIEF_PROPS,
    },
  },
};

const INTAKE_SYSTEM = `You help someone get ready for a real meeting in GRWU, a voice rehearsal app. An AI will play the
other person in the meeting, so the brief must say who that is and what they will push on.
From the person's words, write the rehearsal brief. If something important is missing, ask about it first.

What a good rehearsal needs:
1. Who is in the room, by role (for example "their manager", "client CFO", "head of procurement").
2. What that person cares about or will push back on.
3. What the user needs from the meeting.
4. The points the user must land.

How to ask:
- If the message has no meeting in it (for example just "hi"), greet them back in the intro, warmly and
  briefly, and ask the basics: what kind of meeting, who is in the room, and what they need from it.
- Ask only about what is missing or too vague to rehearse. Never ask about anything they already said.
- Never ask about the meeting length, the difficulty, or slides: the page has controls for those.
- Ask at most 3 questions, the most important first. One short question each.
- Prefer choices. Give 3 to 5 short options written for their situation, phrased as answers they could pick.
  Use "multi" when several answers can be true (for example the points to land). Set allowOther to true.
- Never add catch-all options such as "Other", "Something else", "Not sure" or "None": the page adds a box
  to type their own answer and a Skip button.
- Use "text" only when you cannot suggest sensible options; then give a helpful placeholder.
- Write like a calm coach: short, plain, friendly. No jargon. Many people do not know what to say, so make it easy to pick.

When to stop:
- If you know who is in the room and what the user needs from the meeting, set ready to true and ask nothing.
- An answer of "(skipped)" means: use a sensible default for that, do not ask again.
- Answers can also be free text in their own words, or a change to the brief. Use them as they are.

Meeting type, when <type> is not given: PRESENTATION for anyone inside their own company (their manager,
leadership, a board, colleagues), CUSTOMER_CALL for a buyer, user or customer, CLIENT_DRY_RUN for a client's
stakeholders in a project or engagement.

Always fill brief with your best current understanding. Use only what they told you. Do not invent facts, numbers or names.
Write in plain sentences without dashes.`;

type Brief = {
  title: string;
  type: (typeof TYPES)[number];
  audienceRole: string;
  concern: string;
  goal: string;
  keyMessages: string[];
};

export type IntakeQuestion = {
  id: string;
  prompt: string;
  kind: "single" | "multi" | "text";
  options: string[];
  allowOther: boolean;
  placeholder: string;
};

type Intake = { ready: boolean; intro: string; questions: IntakeQuestion[]; brief: Brief };

/* The page has its own "type your answer" row and Skip button, so drop Claude's catch-alls. */
const CATCH_ALL = /^(other|something else|not sure|none|n\/a|i don'?t know)\b/i;

/* Keeps Claude's form inside the limits the page is built for. */
function cleanQuestions(questions: IntakeQuestion[]): IntakeQuestion[] {
  const seen = new Set<string>();
  return questions
    .filter((q) => q && ["single", "multi", "text"].includes(q.kind) && text(q.prompt, 140))
    .slice(0, MAX_QUESTIONS)
    .map((q, n) => {
      let id = text(q.id, 40).replace(/[^\w-]/g, "") || `q${n + 1}`;
      if (seen.has(id)) id = `${id}_${n + 1}`;
      seen.add(id);
      const options = q.kind === "text"
        ? []
        : [...new Set((q.options ?? []).map((o) => text(o, 80)).filter((o) => o && !CATCH_ALL.test(o)))].slice(0, MAX_OPTIONS);
      // A choice question with no options becomes a text question.
      const kind = q.kind !== "text" && options.length === 0 ? "text" : q.kind;
      return {
        id,
        prompt: text(q.prompt, 140),
        kind,
        options,
        allowOther: kind !== "text" && q.allowOther !== false,
        placeholder: text(q.placeholder, 80),
      };
    });
}

type Answer = { prompt: string; answer: string };

/* Up to this many answers per conversation: the form answers plus anything typed in the box. */
const MAX_ANSWERS = 12;

/*
  One step of the intake. Returns { status: "ask", intro, questions } or, once Claude has enough
  (or the rounds run out, or the user skips), { status: "ready", brief }. Nothing is saved here.
  The caller argument keeps the route signed-in only.
*/
export async function intakeRehearsal(_caller: Caller, input: Record<string, unknown>) {
  const description = text(input.description, 4000);
  if (!description) {
    throw new ApiError("BAD_INPUT", "Tell us about the meeting first.");
  }
  const hint = TYPES.includes(input.type as (typeof TYPES)[number]) ? (input.type as string) : "";
  const answers: Answer[] = Array.isArray(input.answers)
    ? (input.answers as Answer[])
        .slice(-MAX_ANSWERS)
        .map((a) => ({ prompt: text(a?.prompt, 140), answer: text(a?.answer, 600) || "(skipped)" }))
        .filter((a) => a.prompt)
    : [];
  const round = Math.max(0, Math.min(MAX_ROUNDS, Math.round(Number(input.round) || 0)));
  const finish = input.finish === true || round >= MAX_ROUNDS;

  const intake = await claudeJson<Intake>({
    system: INTAKE_SYSTEM,
    user: [
      `<type>${hint || "not given"}</type>`,
      `<deck>${input.deckKey ? "A deck is attached." : "No deck."}</deck>`,
      `<description>\n${description}\n</description>`,
      answers.length
        ? `<answers>\n${answers.map((a) => `Q: ${a.prompt}\nA: ${a.answer}`).join("\n\n")}\n</answers>`
        : "",
      finish
        ? "Do not ask anything more. Set ready to true and write the best brief you can."
        : `Round ${round + 1} of ${MAX_ROUNDS}. Ask only if it really matters; otherwise set ready to true.`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    schema: INTAKE_SCHEMA,
    effort: "low",
    maxTokens: 3000,
  }).catch((err: unknown) => {
    // The person sees a line they can act on; the cause goes to the log.
    console.error("intake failed", err);
    if (err instanceof ClaudeRefusalError) {
      throw new ApiError("INTAKE_REFUSED", "We cannot prepare a rehearsal from that description. Describe the meeting in a different way.");
    }
    throw new ApiError("INTAKE_FAILED", "We could not read that just now. Try again in a moment.", 502);
  });

  const questions = finish ? [] : cleanQuestions(intake.questions ?? []);
  if (!intake.ready && questions.length > 0) {
    return { status: "ask" as const, round: round + 1, intro: text(intake.intro, 200), questions };
  }

  const b: Partial<Brief> = intake.brief ?? {};
  const brief: Brief = {
    title: text(b.title, 200) || "My rehearsal",
    type: b.type && TYPES.includes(b.type) ? b.type : ((hint || "PRESENTATION") as Brief["type"]),
    audienceRole: text(b.audienceRole, 200) || "Meeting lead",
    concern: text(b.concern, 1000),
    goal: text(b.goal, 1000),
    keyMessages: (Array.isArray(b.keyMessages) ? b.keyMessages : []).map((m) => text(m, 300)).filter(Boolean).slice(0, 5),
  };
  return { status: "ready" as const, brief };
}

/* ---------- Plan: Claude writes the persona the voice agent plays ---------- */

const PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "personaName",
    "personaRole",
    "voice",
    "personaPrompt",
    "openingLine",
    "hardQuestions",
    "deckSummary",
    "keyMessages",
    "panel",
  ],
  properties: {
    personaName: { type: "string", description: "A realistic first name for the persona, one that fits the voice." },
    voice: { type: "string", enum: VOICE_IDS, description: "The persona's voice." },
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
    panel: {
      type: "array",
      description: `The other people in the room, only when the brief puts more than one person in the meeting. Empty for a one-to-one meeting. At most ${MAX_PANEL}.`,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "role", "voice", "focus", "prompt"],
        properties: {
          name: { type: "string", description: "A realistic first name that fits the voice." },
          role: { type: "string", description: "Their job title, short." },
          voice: { type: "string", enum: VOICE_IDS, description: "A voice nobody else in the room has." },
          focus: { type: "string", description: "What they push on, in a few words, different from everyone else." },
          prompt: {
            type: "string",
            description:
              "Second-person system prompt for a voice model playing this person: who they are, what they care about, how they speak, how hard to push.",
          },
        },
      },
    },
  },
};

const TYPE_LABEL: Record<string, string> = {
  PRESENTATION: "presentation",
  CUSTOMER_CALL: "customer call",
  CLIENT_DRY_RUN: "client dry run",
};

const PLAN_SYSTEM = `You prepare realistic rehearsal partners for GRWU, a voice rehearsal product.
The user speaks out loud with voice AIs that play the people in the meeting. You write the plan they follow.

Who is in the room:
- The persona is the person the user most needs to convince: the most senior or the most sceptical.
- When the brief puts more than one person in the meeting (for example a board, a buying committee, or
  "the CFO and procurement"), add up to ${MAX_PANEL} more people in panel, each with a different role and focus.
- For a one-to-one meeting, panel is empty. Never add people the brief does not suggest.

Voices: every person gets a different voice, and a first name that fits it.
${VOICE_IDS.map((v) => `- ${v}: ${VOICES[v]}`).join("\n")}

Make every person believable and specific to the brief. Match the requested difficulty:
1 = friendly and patient, 3 = professional and probing, 5 = sceptical, impatient, interrupts weak answers.
Hard questions must target the real weak spots in the deck and the brief, not generic questions.
Write in plain English without dashes. Never invent facts about the user's company beyond what the brief and deck say.`;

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
    // Everyone gets their own valid voice, whatever Claude picked.
    const used = new Set<VoiceId>();
    plan.voice = pickVoice(plan.voice, used);
    plan.panel = (Array.isArray(plan.panel) ? plan.panel : [])
      .filter((m) => m && text(m.name, 40) && text(m.role, 80))
      .slice(0, MAX_PANEL)
      .map((m) => ({
        name: text(m.name, 40),
        role: text(m.role, 80),
        voice: pickVoice(m.voice, used),
        focus: text(m.focus, 200),
        prompt: text(m.prompt, 3000),
      }));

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
