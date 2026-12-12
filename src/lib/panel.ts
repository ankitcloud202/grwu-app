/*
  The audience in a rehearsal: the lead persona and, when the brief puts several people in the
  room, up to MAX_PANEL more (the panel). Each person has their own Amazon Nova Sonic voice. The
  voice agent (ai-backend/main.py) gives the floor from one person to another. Ids are p1 (the
  lead), p2 and p3, in the same order here and in the agent.
*/

/* The English voices of Amazon Nova 2 and 2.5 Sonic (Nova user guide: language support). */
export const VOICES = {
  tiffany: "feminine, US English",
  matthew: "masculine, US English",
  amy: "feminine, British English",
  olivia: "feminine, Australian English",
  kiara: "feminine, Indian English",
  arjun: "masculine, Indian English",
} as const;
export type VoiceId = keyof typeof VOICES;
export const VOICE_IDS = Object.keys(VOICES) as VoiceId[];

export const MAX_PANEL = 2;

export type PanelMember = {
  name: string;
  role: string;
  voice: VoiceId;
  /** What this person pushes on, different from the others. */
  focus: string;
  /** Second-person instructions for the voice model that plays this person. */
  prompt: string;
};

export type Person = { id: string; name: string; role: string };

const isVoice = (v: unknown): v is VoiceId => typeof v === "string" && v in VOICES;
const sound = (v: VoiceId) => VOICES[v].split(",")[0];

/**
 * The voice to use: the one asked for if nobody has it yet, else a free one that sounds alike
 * (feminine or masculine), else any free one. Marks it as used.
 */
export function pickVoice(wanted: unknown, used: Set<VoiceId>): VoiceId {
  const free = VOICE_IDS.filter((v) => !used.has(v));
  const voice =
    (isVoice(wanted) && !used.has(wanted) ? wanted : undefined) ??
    (isVoice(wanted) ? free.find((v) => sound(v) === sound(wanted)) : undefined) ??
    free[0] ??
    "matthew";
  used.add(voice);
  return voice;
}

/** Everyone the user meets, lead first. Works for plans made before panels existed. */
export function audienceOf(
  plan: { personaName?: string; personaRole?: string; panel?: PanelMember[] } | null,
): Person[] {
  const lead: Person = { id: "p1", name: plan?.personaName || "Your audience", role: plan?.personaRole ?? "" };
  const panel = (plan?.panel ?? []).slice(0, MAX_PANEL).map((m, i) => ({ id: `p${i + 2}`, name: m.name, role: m.role }));
  return [lead, ...panel];
}
