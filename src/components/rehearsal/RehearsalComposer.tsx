"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowRight,
  ArrowUp,
  Check,
  Handshake,
  Paperclip,
  PhoneCall,
  Presentation,
  X,
} from "@phosphor-icons/react";
import { LogoMark } from "@/components/brand/Logo";
import { api } from "@/lib/data";
import styles from "@/components/app/app.module.css";
import { IntakeQuestions, SKIPPED, type Answer, type Question } from "./IntakeQuestions";
import local from "./composer.module.css";

/*
  New rehearsal, chat style.
  1. The user describes the meeting in their own words. The chips start the sentence.
  2. Claude asks what is missing, one question at a time (POST /api/rehearsals/intake), at most
     two rounds, or says it is ready and returns the brief.
  3. With no slides or notes attached, the page asks for them once: under the questions, or
     with the brief. Then it saves the rehearsal (POST /api/rehearsals), builds the persona
     (POST /api/rehearsals/:id/plan) and opens the rehearsal.
  After the first message the box docks at the bottom, like a chat app. Type there to answer in
  your own words or change the brief. The attach button is always in the box.
*/

const TYPES = [
  { id: "PRESENTATION", label: "Prep me for a presentation", short: "Presentation", icon: Presentation, starter: "I'm presenting to " },
  { id: "CUSTOMER_CALL", label: "Prep me for a customer call", short: "Customer call", icon: PhoneCall, starter: "I have a call with " },
  { id: "CLIENT_DRY_RUN", label: "Prep me for a client dry run", short: "Client dry run", icon: Handshake, starter: "Dry run with " },
] as const;
type TypeId = (typeof TYPES)[number]["id"];

const LEVELS = [
  { value: 1, label: "Friendly" },
  { value: 3, label: "Probing" },
  { value: 5, label: "Tough" },
] as const;

const LENGTHS = [15, 30, 45, 60];
const MAX_BYTES = 20 * 1024 * 1024;
const FILE_TYPES = /\.(pdf|pptx|docx|txt|md)$/i;
const ACCEPT = [
  ".pdf",
  ".pptx",
  ".docx",
  ".txt",
  ".md",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
].join(",");

type Brief = {
  title: string;
  type: TypeId;
  audienceRole: string;
  concern: string;
  goal: string;
  keyMessages: string[];
};

type Turn =
  | { role: "user"; text: string; file?: string }
  | { role: "ask"; intro: string; questions: Question[]; nudge: boolean }
  | { role: "answers"; items: Answer[]; file?: string }
  | { role: "ready"; brief: Brief; updated?: boolean };

type IntakeReply =
  | { status: "ask"; round: number; intro: string; questions: Question[] }
  | { status: "ready"; brief: Brief };

function Avatar({ animated = false }: { animated?: boolean }) {
  return (
    <span className={local.avatar}>
      <LogoMark size={30} variant="onLight" animated={animated} />
    </span>
  );
}

function FileTag({ name }: { name: string }) {
  return (
    <span className={local.fileTag}>
      <Paperclip size={14} aria-hidden="true" />
      <span>{name}</span>
    </span>
  );
}

export function RehearsalComposer() {
  const router = useRouter();
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [type, setType] = useState<TypeId | null>(null);
  const [difficulty, setDifficulty] = useState(3);
  const [timeSlot, setTimeSlot] = useState(30);
  // A chosen file waits here until the next step uploads it.
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<string>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [saved, setSaved] = useState(false);
  const [dockHeight, setDockHeight] = useState(0);

  // What the async steps read when they run (state in their closures can be stale).
  const desc = useRef("");
  const hint = useRef<TypeId | null>(null);
  const answers = useRef<Answer[]>([]);
  const round = useRef(0);
  const deckKey = useRef<string | undefined>(undefined);
  const pendingFile = useRef<File | null>(null);
  const settings = useRef({ difficulty, timeSlot });
  // Slides or notes were asked for once already (under the questions, or with the brief).
  const nudged = useRef(false);
  // The rehearsal, once saved: a retry then only builds the persona again, never a second rehearsal.
  const createdId = useRef<string | undefined>(undefined);
  // The last network step, so "Try again" repeats exactly that.
  const lastStep = useRef<(() => Promise<void>) | null>(null);

  const busy = !!step;
  const started = turns.length > 0;
  const last = turns[turns.length - 1];
  // The card waiting for an answer, if any.
  const pending = !busy && !error && (last?.role === "ask" || last?.role === "ready") ? last : undefined;

  useEffect(() => {
    settings.current = { difficulty, timeSlot };
  }, [difficulty, timeSlot]);

  useEffect(() => {
    pendingFile.current = file;
  }, [file]);

  // The box grows with the text, up to a limit, then scrolls.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, started ? 200 : 320)}px`;
  }, [text, started]);

  // The docked box covers the bottom of the page, so the thread keeps that much room free.
  useEffect(() => {
    const el = dock.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setDockHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [started]);

  // Keep the newest part of the conversation in view.
  useEffect(() => {
    if (!started) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: calm ? "auto" : "smooth" });
  }, [turns, step, error, started, dockHeight]);

  function pickType(id: TypeId, starter: string) {
    setType(id);
    // Swap the starter while the box holds nothing more than another chip's starter.
    const now = text.trim();
    if (!now || TYPES.some((t) => t.starter.trim() === now)) setText(starter);
    requestAnimationFrame(() => {
      const el = box.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }

  function onFile(f: File | null) {
    setNotice(undefined);
    // Clear the input so the same file can be picked again after removing it.
    if (picker.current) picker.current.value = "";
    if (!f) return;
    if (!FILE_TYPES.test(f.name)) return setNotice("Attach a PDF, PPTX, DOCX, TXT or MD file.");
    if (f.size > MAX_BYTES) return setNotice("The file must be 20 MB or smaller.");
    setFile(f);
  }

  function openPicker() {
    picker.current?.click();
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter adds a line (as in chat apps).
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.currentTarget.form?.requestSubmit();
    }
  }

  /* ---------- Network steps ---------- */

  function fail(err: unknown, fallback: string) {
    setError(err instanceof Error ? err.message : fallback);
    setStep(undefined);
  }

  function perform(action: () => Promise<void>) {
    lastStep.current = action;
    setError(undefined);
    setNotice(undefined);
    void action();
  }

  function retry() {
    if (lastStep.current) perform(lastStep.current);
  }

  /** Uploads the chosen file, if any. False when the upload failed (the error is shown). */
  async function uploadFile(): Promise<boolean> {
    const f = pendingFile.current;
    if (!f) return true;
    setStep(`Uploading ${f.name}`);
    try {
      const upload = await api<{ key: string; url: string; contentType: string }>("/api/decks", {
        body: { fileName: f.name },
      });
      const put = await fetch(upload.url, { method: "PUT", body: f, headers: { "content-type": upload.contentType } });
      if (!put.ok) throw new Error(`We could not upload ${f.name}. Try again.`);
      deckKey.current = upload.key;
      pendingFile.current = null;
      setFile(null);
      return true;
    } catch (err) {
      fail(err, "We could not upload your file. Try again.");
      return false;
    }
  }

  /*
    One intake step: Claude asks again, or returns the brief. review: the user changed the brief,
    so show the new one before building.
  */
  async function intakeStep(finish = false, review = false) {
    if (!(await uploadFile())) return;
    setStep(answers.current.length === 0 && !finish ? "Reading your brief" : "Thinking it through");
    const reply = await api<IntakeReply>("/api/rehearsals/intake", {
      body: {
        description: desc.current,
        type: hint.current ?? undefined,
        answers: answers.current,
        round: round.current,
        finish,
        deckKey: deckKey.current,
      },
    }).catch((err: unknown) => {
      fail(err, "Something went wrong. Try again.");
      return null;
    });
    if (!reply) return;

    if (reply.status === "ask") {
      round.current = reply.round;
      const nudge = !deckKey.current && !nudged.current;
      if (nudge) nudged.current = true;
      setTurns((t) => [...t, { role: "ask", intro: reply.intro, questions: reply.questions, nudge }]);
      setStep(undefined);
      return;
    }

    // Ready. Without slides or notes, show the brief and ask for them once; otherwise go on.
    if (!review && (deckKey.current || nudged.current)) return createStep(reply.brief);
    nudged.current = true;
    setTurns((t) => [...t, { role: "ready", brief: reply.brief, updated: review }]);
    setStep(undefined);
  }

  async function createStep(brief: Brief) {
    if (!createdId.current) {
      if (!(await uploadFile())) return;
      setStep("Saving your rehearsal");
      const made = await api<{ id: string }>("/api/rehearsals", {
        body: {
          ...brief,
          difficulty: settings.current.difficulty,
          timeSlotMin: settings.current.timeSlot,
          deckKey: deckKey.current,
        },
      }).catch((err: unknown) => {
        fail(err, "We could not save your rehearsal. Try again.");
        return null;
      });
      if (!made) return;
      createdId.current = made.id;
      setSaved(true);
    }
    const id = createdId.current;
    setStep("Claude is preparing your audience");
    try {
      // The plan can take close to a minute. If this call is cut off, the plan still saves and
      // the rehearsal page waits for it.
      await api(`/api/rehearsals/${id}/plan`, { method: "POST" }).catch((err: Error) => {
        if (!/longer than usual/.test(err.message)) throw err;
      });
      router.push(`/rehearsals/${id}`);
    } catch (err) {
      fail(err, "We could not build your audience. Try again.");
    }
  }

  /* ---------- What the user does ---------- */

  function begin(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const d = text.trim();
    if (d.length < 12) return setNotice("Tell us a little about the meeting first.");
    desc.current = d;
    hint.current = type;
    answers.current = [];
    round.current = 0;
    setText("");
    setTurns([{ role: "user", text: d, file: file?.name }]);
    perform(() => intakeStep());
  }

  function send(e: FormEvent) {
    e.preventDefault();
    if (busy || saved) return;
    const msg = text.trim();
    if (!msg && !file) return;
    const card = pending;
    setText("");
    setTurns((t) => [...t, { role: "user", text: msg, file: file?.name }]);
    // Only a file, with the brief on screen: build the audience with it.
    if (card?.role === "ready" && !msg) return perform(() => createStep(card.brief));
    const prompt =
      card?.role === "ask"
        ? "Their reply to your questions, in their own words"
        : card?.role === "ready"
          ? "A change to the brief"
          : "More details";
    answers.current = [...answers.current, { prompt, answer: msg || `They attached ${file?.name}` }];
    perform(() => intakeStep(false, card?.role === "ready"));
  }

  function answer(items: Answer[]) {
    answers.current = [...answers.current, ...items];
    setTurns((t) => [...t, { role: "answers", items, file: file?.name }]);
    perform(() => intakeStep());
  }

  function skipAll() {
    setTurns((t) => [...t, { role: "user", text: "Skip the questions.", file: file?.name }]);
    perform(() => intakeStep(true));
  }

  function startOver() {
    setTurns([]);
    setText("");
    setFile(null);
    setSaved(false);
    setError(undefined);
    setNotice(undefined);
    setStep(undefined);
    desc.current = "";
    answers.current = [];
    round.current = 0;
    deckKey.current = undefined;
    nudged.current = false;
    createdId.current = undefined;
    lastStep.current = null;
    requestAnimationFrame(() => box.current?.focus());
  }

  /* ---------- Pieces shared by the first box and the docked box ---------- */

  const attachButton = (
    <label className={local.tool} title="Attach slides or notes: PDF, PPTX, DOCX, TXT or MD, up to 20 MB">
      <Paperclip size={18} aria-hidden="true" />
      <span className={local.toolText}>Attach</span>
      <input
        ref={picker}
        type="file"
        accept={ACCEPT}
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        disabled={saved}
        aria-label="Attach slides or notes"
      />
    </label>
  );

  const attachment = file && (
    <div className={local.file}>
      <Paperclip size={16} aria-hidden="true" />
      <span>{file.name}</span>
      <button type="button" onClick={() => setFile(null)} aria-label={`Remove ${file.name}`} disabled={busy}>
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );

  const lengthSelect = (
    <label className={local.selectWrap}>
      <span className="sr-only">Meeting length</span>
      <select value={timeSlot} onChange={(e) => setTimeSlot(Number(e.target.value))} disabled={saved}>
        {LENGTHS.map((m) => (
          <option key={m} value={m}>
            {m} min
          </option>
        ))}
      </select>
    </label>
  );

  if (!started) {
    return (
      <div className={local.wrap}>
        <div className={local.hero}>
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
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          <form className={local.composer} onSubmit={begin}>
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
              placeholder="I'm presenting the Q3 numbers to the board on Thursday. The CFO will push on payback. I need approval for the pilot."
            />
            {attachment}
            <div className={local.bar}>
              {attachButton}
              <div className={local.segment} role="radiogroup" aria-label="How tough">
                {LEVELS.map((l) => (
                  <button
                    key={l.value}
                    type="button"
                    role="radio"
                    aria-checked={difficulty === l.value}
                    onClick={() => setDifficulty(l.value)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              {lengthSelect}
              <button type="submit" className={local.send} disabled={!text.trim()}>
                <ArrowUp size={18} weight="bold" aria-hidden="true" />
                <span>Prep me</span>
              </button>
            </div>
          </form>

          <p className={local.status} aria-live="polite">
            {notice ? <span className={local.error}>{notice}</span> : "Enter to send, Shift+Enter for a new line."}
          </p>
        </div>
      </div>
    );
  }

  const placeholder = saved
    ? "Building your audience…"
    : pending?.role === "ask"
      ? "Or reply in your own words"
      : pending?.role === "ready"
        ? "Anything to change? Tell me here"
        : "Add more detail";

  return (
    <div className={local.wrap} style={{ paddingBottom: dockHeight + 24 }}>
      <div className={local.threadTop}>
        <button type="button" className={local.ghost} onClick={startOver} disabled={busy}>
          <ArrowCounterClockwise size={16} aria-hidden="true" />
          Start over
        </button>
      </div>

      <ol className={local.thread} aria-label="Conversation">
        {turns.map((t, n) => {
          const active = t === pending;

          if (t.role === "user") {
            return (
              <li key={n} className={local.turnUser}>
                <div className={local.bubble}>
                  {t.text && <p>{t.text}</p>}
                  {t.file && <FileTag name={t.file} />}
                </div>
              </li>
            );
          }

          if (t.role === "answers") {
            return (
              <li key={n} className={local.turnUser}>
                <div className={local.bubble}>
                  <dl className={local.answers}>
                    {t.items.map((a) => (
                      <div key={a.prompt}>
                        <dt>{a.prompt}</dt>
                        <dd data-skipped={a.answer === SKIPPED || undefined}>{a.answer === SKIPPED ? "Skipped" : a.answer}</dd>
                      </div>
                    ))}
                  </dl>
                  {t.file && <FileTag name={t.file} />}
                </div>
              </li>
            );
          }

          if (t.role === "ask") {
            return (
              <li key={n} className={local.turnAi}>
                <Avatar />
                <div className={local.aiBody}>
                  <p className={local.aiText}>{t.intro || "A few quick questions."}</p>
                  {active && <IntakeQuestions questions={t.questions} onSubmit={answer} onSkipAll={skipAll} />}
                  {active && t.nudge && (
                    <div className={local.nudge}>
                      {file ? (
                        <>
                          <Check size={16} aria-hidden="true" />
                          <span>
                            <b>{file.name}</b> goes with your answers.
                          </span>
                        </>
                      ) : (
                        <>
                          <Paperclip size={16} aria-hidden="true" />
                          <span>Have slides or notes? Your audience will read them first.</span>
                          <button type="button" className={local.nudgeBtn} onClick={openPicker}>
                            Attach
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          }

          const kind = TYPES.find((x) => x.id === t.brief.type)?.short;
          return (
            <li key={n} className={local.turnAi}>
              <Avatar />
              <div className={local.aiBody}>
                <p className={local.aiText}>
                  {t.updated
                    ? "Here is the updated brief."
                    : active
                      ? "Here is your brief. Slides or notes make the questions sharper, so add them if you have them."
                      : "Here is your brief."}
                </p>
                <div className={local.brief}>
                  <dl className={local.briefList}>
                    <div>
                      <dt>Meeting</dt>
                      <dd>
                        {t.brief.title}
                        {kind && <span className={local.briefKind}>{kind}</span>}
                      </dd>
                    </div>
                    <div>
                      <dt>With</dt>
                      <dd>{t.brief.audienceRole}</dd>
                    </div>
                    {t.brief.goal && (
                      <div>
                        <dt>Your goal</dt>
                        <dd>{t.brief.goal}</dd>
                      </div>
                    )}
                    {t.brief.concern && (
                      <div>
                        <dt>They will push on</dt>
                        <dd>{t.brief.concern}</dd>
                      </div>
                    )}
                  </dl>
                  {active && (
                    <div className={local.briefFoot}>
                      {file ? (
                        <span className={local.briefFile}>
                          <Check size={16} aria-hidden="true" />
                          {file.name}
                        </span>
                      ) : (
                        <button type="button" className={local.ghost} onClick={openPicker}>
                          <Paperclip size={16} aria-hidden="true" />
                          Add slides or notes
                        </button>
                      )}
                      <button type="button" className={local.qNext} onClick={() => perform(() => createStep(t.brief))}>
                        Build my audience
                        <ArrowRight size={16} weight="bold" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}

        {busy && (
          <li className={local.turnAi} aria-live="polite">
            <Avatar animated />
            <p className={local.thinking}>
              <span className={local.shimmer}>{step}…</span>
            </p>
          </li>
        )}

        {error && (
          <li className={local.turnAi} role="alert">
            <Avatar />
            <div className={local.aiBody}>
              <p className={`${local.aiText} ${local.error}`}>{error}</p>
              <button type="button" className={local.ghost} onClick={retry}>
                <ArrowClockwise size={16} aria-hidden="true" />
                Try again
              </button>
            </div>
          </li>
        )}
      </ol>

      <div ref={dock} className={local.dock}>
        <form className={`${local.composer} ${local.docked}`} onSubmit={send}>
          {attachment}
          <label className="sr-only" htmlFor="reply">
            Message
          </label>
          <textarea
            id="reply"
            ref={box}
            className={local.text}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={saved}
            placeholder={placeholder}
          />
          <div className={local.bar}>
            {attachButton}
            <label className={local.selectWrap}>
              <span className="sr-only">How tough</span>
              <select value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))} disabled={saved}>
                {LEVELS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            {lengthSelect}
            <button
              type="submit"
              className={local.sendRound}
              aria-label="Send"
              disabled={busy || saved || (!text.trim() && !file)}
            >
              <ArrowUp size={18} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </form>
        {notice && (
          <p className={local.dockNote} role="status">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}
