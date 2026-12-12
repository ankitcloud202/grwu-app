"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, CircleNotch } from "@phosphor-icons/react";
import local from "./composer.module.css";

/*
  Claude's questions, rendered as a form. The catalogue is fixed (like Vercel's json-render):
  "single" (pick one), "multi" (pick any) and "text" (type a short answer). The page adds
  "Not sure" to single choices and "Other" (with a box to type in) where Claude allows it,
  so nobody is stuck when none of the options fit. Every question can be left blank.
*/

export type Question = {
  id: string;
  prompt: string;
  kind: "single" | "multi" | "text";
  options: string[];
  allowOther: boolean;
  placeholder: string;
};

export type Answer = { prompt: string; answer: string };

const OTHER = "__other__";
const NOT_SURE = "Not sure";
const SKIPPED = "(skipped)";

type Props = {
  intro: string;
  questions: Question[];
  busy: boolean;
  onSubmit: (answers: Answer[]) => void;
  onSkip: () => void;
};

export function IntakeQuestions({ intro, questions, busy, onSubmit, onSkip }: Props) {
  // Picked options per question (one for single, any for multi) and the typed text.
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const first = useRef<HTMLFieldSetElement>(null);

  useEffect(() => {
    first.current?.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
  }, []);

  function toggle(q: Question, value: string) {
    setPicked((p) => {
      const now = p[q.id] ?? [];
      if (q.kind === "single") return { ...p, [q.id]: [value] };
      return { ...p, [q.id]: now.includes(value) ? now.filter((v) => v !== value) : [...now, value] };
    });
  }

  function answerFor(q: Question): string {
    const other = (typed[q.id] ?? "").trim();
    if (q.kind === "text") return other || SKIPPED;
    const chosen = (picked[q.id] ?? []).map((v) => (v === OTHER ? other : v)).filter(Boolean);
    return chosen.length ? chosen.join("; ") : SKIPPED;
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    onSubmit(questions.map((q) => ({ prompt: q.prompt, answer: answerFor(q) })));
  }

  return (
    <form className={local.askCard} onSubmit={submit} aria-busy={busy}>
      {intro && <p className={local.askIntro}>{intro}</p>}

      {questions.map((q, n) => {
        const values = picked[q.id] ?? [];
        const otherOn = values.includes(OTHER);
        const options = q.kind === "single" && !q.options.includes(NOT_SURE) ? [...q.options, NOT_SURE] : q.options;
        return (
          <fieldset key={q.id} ref={n === 0 ? first : undefined} className={local.question} disabled={busy}>
            <legend className={local.questionPrompt}>
              <span className={local.questionNum}>{n + 1}</span>
              {q.prompt}
              {q.kind === "multi" && <span className={local.questionHint}>Pick any</span>}
            </legend>

            {q.kind === "text" ? (
              <input
                className={local.answerText}
                type="text"
                value={typed[q.id] ?? ""}
                onChange={(e) => setTyped((t) => ({ ...t, [q.id]: e.target.value }))}
                placeholder={q.placeholder || "Type your answer"}
                aria-label={q.prompt}
                maxLength={300}
              />
            ) : (
              <>
                <div className={local.options}>
                  {options.map((o) => (
                    <label key={o} className={local.option} data-on={values.includes(o) || undefined}>
                      <input
                        type={q.kind === "single" ? "radio" : "checkbox"}
                        name={q.id}
                        checked={values.includes(o)}
                        onChange={() => toggle(q, o)}
                      />
                      {o}
                    </label>
                  ))}
                  {q.allowOther && (
                    <label className={local.option} data-on={otherOn || undefined}>
                      <input
                        type={q.kind === "single" ? "radio" : "checkbox"}
                        name={q.id}
                        checked={otherOn}
                        onChange={() => toggle(q, OTHER)}
                      />
                      Other…
                    </label>
                  )}
                </div>
                {otherOn && (
                  <input
                    className={local.answerText}
                    type="text"
                    value={typed[q.id] ?? ""}
                    onChange={(e) => setTyped((t) => ({ ...t, [q.id]: e.target.value }))}
                    placeholder={q.placeholder || "Type your own answer"}
                    aria-label={`${q.prompt} (your own answer)`}
                    maxLength={300}
                    autoFocus
                  />
                )}
              </>
            )}
          </fieldset>
        );
      })}

      <div className={local.askBar}>
        <button type="button" className={local.ghost} onClick={onSkip} disabled={busy}>
          Skip questions
        </button>
        <button type="submit" className={local.send} disabled={busy}>
          {busy ? (
            <CircleNotch size={18} className={local.spin} aria-hidden="true" />
          ) : (
            <ArrowRight size={18} weight="bold" aria-hidden="true" />
          )}
          <span>{busy ? "Working" : "Continue"}</span>
        </button>
      </div>
    </form>
  );
}
