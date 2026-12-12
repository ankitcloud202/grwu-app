"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { ArrowLeft, ArrowRight, Check, PencilSimple } from "@phosphor-icons/react";
import local from "./composer.module.css";

/*
  Claude's questions, one at a time. The catalogue is fixed (like Vercel's json-render):
  "single" (pick one), "multi" (pick any) and "text" (type a short answer). Choice questions end
  with a row to type your own answer. Every question can be skipped.
  Keys: 1 to 5 pick an option, Enter goes on. A clicked single choice moves on by itself.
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

export const SKIPPED = "(skipped)";

/* Long enough to see the tick, short enough to feel instant. */
const ADVANCE_MS = 260;

type Picks = Record<string, string[]>;
type Typed = Record<string, string>;

function answerFor(q: Question, picked: Picks, typed: Typed): string {
  const mine = (typed[q.id] ?? "").trim();
  const chosen = picked[q.id] ?? [];
  if (q.kind === "text") return mine || SKIPPED;
  if (q.kind === "single") return mine || chosen[0] || SKIPPED;
  const all = mine ? [...chosen, mine] : chosen;
  return all.length ? all.join("; ") : SKIPPED;
}

type Props = {
  questions: Question[];
  onSubmit: (answers: Answer[]) => void;
  onSkipAll: () => void;
};

export function IntakeQuestions({ questions, onSubmit, onSkipAll }: Props) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<Picks>({});
  const [typed, setTyped] = useState<Typed>({});
  const card = useRef<HTMLFormElement>(null);
  const timer = useRef(0);

  const count = questions.length;
  const q = questions[step];
  const last = step === count - 1;
  const values = picked[q.id] ?? [];
  const own = typed[q.id] ?? "";

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // The card takes focus, so number keys work at once; Tab then reaches the options. It never
  // takes focus from a box the user is typing in.
  useEffect(() => {
    const root = card.current;
    const now = document.activeElement;
    if (!root || (now && now !== document.body && !root.contains(now))) return;
    root.focus({ preventScroll: true });
  }, [step]);

  function submit(p: Picks = picked, t: Typed = typed) {
    window.clearTimeout(timer.current);
    onSubmit(questions.map((x) => ({ prompt: x.prompt, answer: answerFor(x, p, t) })));
  }

  function next() {
    window.clearTimeout(timer.current);
    if (last) submit();
    else setStep(step + 1);
  }

  function back() {
    window.clearTimeout(timer.current);
    setStep(Math.max(0, step - 1));
  }

  function skip() {
    const p = { ...picked, [q.id]: [] };
    const t = { ...typed, [q.id]: "" };
    setPicked(p);
    setTyped(t);
    if (last) submit(p, t);
    else setStep(step + 1);
  }

  function select(option: string) {
    if (q.kind === "single") {
      setPicked((p) => ({ ...p, [q.id]: [option] }));
      setTyped((t) => ({ ...t, [q.id]: "" }));
      return;
    }
    setPicked((p) => {
      const now = p[q.id] ?? [];
      return { ...p, [q.id]: now.includes(option) ? now.filter((v) => v !== option) : [...now, option] };
    });
  }

  // A single choice made with a click (or a number key) moves on. Arrow keys only move the pick.
  function advanceSoon() {
    if (q.kind !== "single" || last) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStep((s) => Math.min(s + 1, count - 1)), ADVANCE_MS);
  }

  function onOptionClick(e: MouseEvent<HTMLInputElement>) {
    if (e.detail > 0) advanceSoon();
  }

  function typeOwn(value: string) {
    setTyped((t) => ({ ...t, [q.id]: value }));
    if (q.kind === "single" && value.trim()) setPicked((p) => ({ ...p, [q.id]: [] }));
  }

  function onKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if ((e.target as HTMLElement).matches("input[type='text'], textarea")) return;
    const n = Number(e.key);
    if (q.kind !== "text" && Number.isInteger(n) && n >= 1 && n <= q.options.length) {
      e.preventDefault();
      select(q.options[n - 1]);
      advanceSoon();
    }
  }

  return (
    <form
      ref={card}
      tabIndex={-1}
      className={local.qCard}
      onSubmit={(e) => {
        e.preventDefault();
        next();
      }}
      onKeyDown={onKeyDown}
      aria-label="Claude's questions"
    >
      {count > 1 && (
        <div className={local.qSteps} aria-hidden="true">
          {questions.map((x, i) => (
            <i key={x.id} data-on={i <= step || undefined} />
          ))}
        </div>
      )}

      <div className={local.qHead}>
        {step > 0 && (
          <button type="button" className={local.qBack} onClick={back} aria-label="Previous question">
            <ArrowLeft size={14} aria-hidden="true" />
          </button>
        )}
        <span className={local.qCount}>
          {count > 1 ? `Question ${step + 1} of ${count}` : "One question"}
          {q.kind === "multi" && " · pick any"}
        </span>
        {count > 1 && (
          <button type="button" className={local.qLink} onClick={onSkipAll}>
            Skip all
          </button>
        )}
      </div>

      <fieldset key={q.id} className={local.qBody}>
        <legend className={local.qPrompt}>{q.prompt}</legend>

        {q.kind === "text" ? (
          <input
            className={local.qText}
            type="text"
            value={own}
            onChange={(e) => typeOwn(e.target.value)}
            placeholder={q.placeholder || "Type your answer"}
            aria-label={q.prompt}
            maxLength={300}
          />
        ) : (
          <div className={local.qOptions}>
            {q.options.map((o, i) => {
              const on = values.includes(o);
              return (
                <label key={o} className={local.qOption} data-on={on || undefined}>
                  <input
                    type={q.kind === "single" ? "radio" : "checkbox"}
                    name={q.id}
                    checked={on}
                    onChange={() => select(o)}
                    onClick={onOptionClick}
                  />
                  <kbd className={local.qKey} aria-hidden="true">
                    {i + 1}
                  </kbd>
                  <span className={local.qLabel}>{o}</span>
                  <Check size={16} weight="bold" className={local.qTick} aria-hidden="true" />
                </label>
              );
            })}
            {q.allowOther && (
              <label className={`${local.qOption} ${local.qOwnRow}`} data-on={own.trim() ? true : undefined}>
                <span className={local.qKey} aria-hidden="true">
                  <PencilSimple size={12} />
                </span>
                <input
                  type="text"
                  className={local.qOwn}
                  value={own}
                  onChange={(e) => typeOwn(e.target.value)}
                  placeholder="Or type your own answer"
                  aria-label="Your own answer"
                  maxLength={300}
                />
              </label>
            )}
          </div>
        )}
      </fieldset>

      <div className={local.qFoot}>
        <button type="button" className={local.ghost} onClick={skip}>
          Skip
        </button>
        <button type="submit" className={local.qNext}>
          {last ? "Continue" : "Next"}
          <ArrowRight size={16} weight="bold" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
