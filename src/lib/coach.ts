/*
  The GRWU coach: the parrot mascot (src/components/brand/Logo.tsx). In the live rehearsal it
  sits in the call as its own tile, listens, takes notes, and writes the feedback afterwards.
  Change the name here and everywhere follows.
*/
export const COACH_NAME = "Kiko";

/* Filler words. The live coach counts them as you speak; the feedback uses the same list. */
export const FILLERS = /\b(um+|uh+|erm+|ah+|like|you know|sort of|kind of|basically|actually|literally)\b/gi;

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
export const countFillers = (text: string) => text.match(FILLERS)?.length ?? 0;
