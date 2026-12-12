"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowCounterClockwise,
  ArrowUp,
  CircleNotch,
  Handshake,
  Paperclip,
  PhoneCall,
  Presentation,
  X,
} from "@phosphor-icons/react";
import { LogoMark } from "@/components/brand/Logo";
import { api } from "@/lib/data";
import styles from "@/components/app/app.module.css";
import { IntakeQuestions, type Answer, type Question } from "./IntakeQuestions";
import local from "./composer.module.css";

/*
  New rehearsal, chat style. The user describes the meeting in their own words. Claude either
  builds the brief at once, or asks a few questions as a form (POST /api/rehearsals/intake),
  at most two rounds. Then the persona is built (POST /api/rehearsals/:id/plan) and the page
  opens the rehearsal. The chips set the meeting type and start the sentence; the row in the
  box holds the deck, difficulty and length.
*/

const TYPES = [
  { id: "PRESENTATION", label: "Prep me for a presentation", icon: Presentation, starter: "I'm presenting to " },
  { id: "CUSTOMER_CALL", label: "Prep me for a customer call", icon: PhoneCall, starter: "I have a call with " },
  { id: "CLIENT_DRY_RUN", label: "Prep me for a client dry run", icon: Handshake, starter: "Dry run with " },
] as const;
type TypeId = (typeof TYPES)[number]["id"];

const LEVELS = [
  { value: 1, label: "Friendly" },
  { value: 3, label: "Probing" },
  { value: 5, label: "Tough" },
] as const;

const LENGTHS = [15, 30, 45, 60];
const MAX_BYTES = 20 * 1024 * 1024;

type Turn =
  | { role: "user"; text: string }
  | { role: "ask"; intro: string; questions: Question[] }
  | { role: "answers"; items: Answer[] };

type IntakeReply =
  | { status: "ask"; round: number; intro: string; questions: Question[] }
  | { status: "created"; id: string };

export function RehearsalComposer() {
  const router = useRouter();
  const box = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [type, setType] = useState<TypeId | null>(null);
  const [difficulty, setDifficulty] = useState(3);
  const [timeSlot, setTimeSlot] = useState(30);
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<string>();
  const [error, setError] = useState<string>();

  // The conversation so far. Empty until the first message is sent.
  const [turns, setTurns] = useState<Turn[]>([]);
  const [description, setDescription] = useState("");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [round, setRound] = useState(0);
  const deckKey = useRef<string | undefined>(undefined);
  // The rehearsal, once saved: a retry then only builds the persona again, never a second rehearsal.
  const createdId = useRef<string | undefined>(undefined);
  // The last intake call, so "Try again" repeats exactly that step.
  const lastCall = useRef<{ desc: string; sofar: Answer[]; atRound: number; finish: boolean } | null>(null);
  const busy = !!step;
  const started = turns.length > 0;

  // The box grows with the text, up to a limit, then scrolls.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [text]);

  // Keep the newest part of the conversation in view.
  useEffect(() => {
    if (started) end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [turns, step, started]);

  function pickType(id: TypeId, starter: string) {
    setType(id);
    if (!text.trim()) setText(starter);
    requestAnimationFrame(() => {
      const el = box.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }

  function onFile(f: File | null) {
    setError(undefined);
    if (!f) return setFile(null);
    if (!/\.(pdf|pptx)$/i.test(f.name)) return setError("Attach a PDF or PPTX deck.");
    if (f.size > MAX_BYTES) return setError("The deck must be 20 MB or smaller.");
    setFile(f);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter adds a line (as in chat apps).
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.currentTarget.form?.requestSubmit();
    }
  }

  /* One intake step. Claude asks again, or the rehearsal is saved and the persona built. */
  async function runIntake(desc: string, sofar: Answer[], atRound: number, finish = false) {
    setError(undefined);
    lastCall.current = { desc, sofar, atRound, finish };
    try {
      if (createdId.current) return await buildPersona(createdId.current);
      setStep(atRound === 0 && !finish ? "Reading your brief" : "Thinking it through");
      const reply = await api<IntakeReply>("/api/rehearsals/intake", {
        body: {
          description: desc,
          type: type ?? undefined,
          answers: sofar,
          round: atRound,
          finish,
          difficulty,
          timeSlotMin: timeSlot,
          deckKey: deckKey.current,
        },
      });

      if (reply.status === "ask") {
        setRound(reply.round);
        setTurns((t) => [...t, { role: "ask", intro: reply.intro, questions: reply.questions }]);
        setStep(undefined);
        return;
      }

      createdId.current = reply.id;
      await buildPersona(reply.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setStep(undefined);
    }
  }

  async function buildPersona(id: string) {
    setStep("Claude is preparing your audience");
    // The plan can take close to a minute. If this call is cut off, the plan still saves and
    // the rehearsal page waits for it.
    await api(`/api/rehearsals/${id}/plan`, { method: "POST" }).catch((err: Error) => {
      if (!/longer than usual/.test(err.message)) throw err;
    });
    router.push(`/rehearsals/${id}`);
  }

  function retry() {
    const c = lastCall.current;
    if (c) void runIntake(c.desc, c.sofar, c.atRound, c.finish);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(undefined);
    const desc = text.trim();
    if (desc.length < 12) return setError("Tell us a little about the meeting first.");
    try {
      if (file && !deckKey.current) {
        setStep("Uploading your deck");
        const upload = await api<{ key: string; url: string; contentType: string }>("/api/decks", {
          body: { fileName: file.name },
        });
        const put = await fetch(upload.url, { method: "PUT", body: file, headers: { "content-type": upload.contentType } });
        if (!put.ok) throw new Error("We could not upload your deck. Try again.");
        deckKey.current = upload.key;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not upload your deck. Try again.");
      setStep(undefined);
      return;
    }
    setDescription(desc);
    setTurns([{ role: "user", text: desc }]);
    await runIntake(desc, [], 0);
  }

  function answer(items: Answer[]) {
    const all = [...answers, ...items];
    setAnswers(all);
    setTurns((t) => [...t, { role: "answers", items }]);
    void runIntake(description, all, round);
  }

  function skip() {
    void runIntake(description, answers, round, true);
  }

  function startOver() {
    setTurns([]);
    setAnswers([]);
    setRound(0);
    setDescription("");
    createdId.current = undefined;
    lastCall.current = null;
    setError(undefined);
    setStep(undefined);
    requestAnimationFrame(() => box.current?.focus());
  }

  const last = turns[turns.length - 1];

  return (
    <div className={local.wrap}>
      {!started ? (
        <>
          <div className={local.head}>
            <h1 className={styles.title}>
              What are you getting <em>ready</em> for?
            </h1>
            <p className={styles.lead}>Describe the meeting in your own words. Claude asks if anything is missing.</p>
          </div>

          <div className={local.chips} role="group" aria-label="Meeting type">
            {TYPES.map(({ id, label, icon: Icon, starter }) => (
              <button
                key={id}
                type="button"
                className={local.chip}
                aria-pressed={type === id}
                onClick={() => pickType(id, starter)}
                disabled={busy}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          <form className={local.composer} onSubmit={submit} aria-busy={busy}>
            <label className="sr-only" htmlFor="brief">
              Describe the meeting
            </label>
            <textarea
              id="brief"
              ref={box}
              className={local.text}
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              disabled={busy}
              placeholder="I'm presenting the Q3 numbers to the board on Thursday. The CFO will push on payback. I need approval for the pilot."
            />

            {file && (
              <div className={local.file}>
                <Paperclip size={16} aria-hidden="true" />
                <span>{file.name}</span>
                <button type="button" onClick={() => setFile(null)} aria-label={`Remove ${file.name}`} disabled={busy}>
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            )}

            <div className={local.bar}>
              <label className={local.tool} title="Attach a deck (PDF or PPTX, up to 20 MB)">
                <Paperclip size={18} aria-hidden="true" />
                <span className={local.toolText}>Deck</span>
                <input
                  type="file"
                  accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                  onChange={(e) => onFile(e.target.files?.[0] ?? null)}
                  disabled={busy}
                  aria-label="Attach a deck"
                />
              </label>

              <div className={local.segment} role="radiogroup" aria-label="How tough">
                {LEVELS.map((l) => (
                  <button
                    key={l.value}
                    type="button"
                    role="radio"
                    aria-checked={difficulty === l.value}
                    onClick={() => setDifficulty(l.value)}
                    disabled={busy}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              <label className={local.selectWrap}>
                <span className="sr-only">Meeting length</span>
                <select value={timeSlot} onChange={(e) => setTimeSlot(Number(e.target.value))} disabled={busy}>
                  {LENGTHS.map((m) => (
                    <option key={m} value={m}>
                      {m} min
                    </option>
                  ))}
                </select>
              </label>

              <button type="submit" className={local.send} disabled={busy || !text.trim()}>
                {busy ? (
                  <CircleNotch size={18} className={local.spin} aria-hidden="true" />
                ) : (
                  <ArrowUp size={18} weight="bold" aria-hidden="true" />
                )}
                <span>{busy ? "Working" : "Prep me"}</span>
              </button>
            </div>
          </form>

          <p className={local.status} aria-live="polite">
            {error ? <span className={local.error}>{error}</span> : step ? `${step}…` : "Enter to send, Shift+Enter for a new line."}
          </p>
        </>
      ) : (
        <>
          <div className={local.threadHead}>
            <h1 className={local.threadTitle}>New rehearsal</h1>
            <button type="button" className={local.ghost} onClick={startOver} disabled={busy}>
              <ArrowCounterClockwise size={16} aria-hidden="true" />
              Start over
            </button>
          </div>

          <ol className={local.thread} aria-label="Conversation">
            {turns.map((t, n) => (
              <li key={n} className={t.role === "ask" ? local.turnAi : local.turnUser}>
                {t.role === "user" && <p className={local.bubble}>{t.text}</p>}

                {t.role === "answers" && (
                  <dl className={local.bubble}>
                    {t.items.map((a) => (
                      <div key={a.prompt} className={local.answerRow}>
                        <dt>{a.prompt}</dt>
                        <dd>{a.answer === "(skipped)" ? "Skipped" : a.answer}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                {t.role === "ask" && (
                  <>
                    <span className={local.avatar}>
                      <LogoMark size={30} variant="onLight" />
                    </span>
                    {t === last && !busy ? (
                      <IntakeQuestions
                        intro={t.intro}
                        questions={t.questions}
                        busy={busy}
                        onSubmit={answer}
                        onSkip={skip}
                      />
                    ) : (
                      <div className={local.askDone}>
                        {t.intro && <p className={local.askIntro}>{t.intro}</p>}
                        <ul>
                          {t.questions.map((q) => (
                            <li key={q.id}>{q.prompt}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </li>
            ))}

            {busy && (
              <li className={local.turnAi} aria-live="polite">
                <span className={local.avatar}>
                  <LogoMark size={30} variant="onLight" />
                </span>
                <p className={local.thinking}>
                  <CircleNotch size={16} className={local.spin} aria-hidden="true" />
                  {step}…
                </p>
              </li>
            )}

            {error && (
              <li className={local.turnAi} role="alert">
                <span className={local.avatar}>
                  <LogoMark size={30} variant="onLight" />
                </span>
                <div className={local.askDone}>
                  <p className={local.error}>{error}</p>
                  <button type="button" className={local.ghost} onClick={retry}>
                    Try again
                  </button>
                </div>
              </li>
            )}
          </ol>
          <div ref={end} />
        </>
      )}
    </div>
  );
}
