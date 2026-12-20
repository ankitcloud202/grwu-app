/*
  The GRWU coach: the parrot mascot (src/components/brand/Logo.tsx). In the live rehearsal it
  sits in the call as its own tile, listens, takes notes, and writes the feedback afterwards.
  Change the name here and everywhere follows.
*/
export const COACH_NAME = "Kiko";

/* Filler words, counted in the feedback (src/lib/server/sessions.ts). The live coach shows no numbers. */
export const FILLERS = /\b(um+|uh+|erm+|ah+|like|you know|sort of|kind of|basically|actually|literally)\b/gi;

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
export const countFillers = (text: string) => text.match(FILLERS)?.length ?? 0;

/** A turn of the transcript, as far as the measurements need it. */
export type SpokenTurn = { role: "user" | "persona"; text: string; startSec: number; endSec: number };

/* Pace and fillers we can measure from the transcript; Claude does the judgement parts. */
export function deliveryMetrics(t: { durationSec: number; turns: SpokenTurn[] }) {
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
