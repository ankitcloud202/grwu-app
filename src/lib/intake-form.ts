/*
  The form Claude may ask in the "Prep me" box (src/lib/server/rehearsals.ts). Claude's answer
  is JSON limited to three kinds of control. cleanQuestions keeps that form inside the limits the
  page is built for, whatever Claude sends, so the model can never inject other UI.
  Plain functions with no imports (tests/intake-form.test.ts).
*/
export const MAX_QUESTIONS = 3;
export const MAX_OPTIONS = 5;

export type IntakeQuestion = {
  id: string;
  prompt: string;
  kind: "single" | "multi" | "text";
  options: string[];
  allowOther: boolean;
  placeholder: string;
};

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/* The page has its own "type your answer" row and Skip button, so drop Claude's catch-alls. */
const CATCH_ALL = /^(other|something else|not sure|none|n\/a|i don'?t know)\b/i;

export function cleanQuestions(questions: IntakeQuestion[]): IntakeQuestion[] {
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
