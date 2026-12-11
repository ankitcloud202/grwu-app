"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FilePlus, Handshake, PhoneCall, Presentation, X } from "@phosphor-icons/react";
import { api } from "@/lib/data";
import styles from "@/components/app/app.module.css";
import form from "@/components/auth/form.module.css";
import local from "./rehearsal.module.css";

const TYPES = [
  { id: "PRESENTATION", label: "Presentation", icon: Presentation, hint: "Board, leadership, conference" },
  { id: "CUSTOMER_CALL", label: "Customer call", icon: PhoneCall, hint: "Buyer, user, unhappy customer" },
  { id: "CLIENT_DRY_RUN", label: "Client dry run", icon: Handshake, hint: "Real stakeholders, by role" },
] as const;

const MAX_BYTES = 20 * 1024 * 1024;

export function NewRehearsal() {
  const router = useRouter();
  const [type, setType] = useState<(typeof TYPES)[number]["id"]>("PRESENTATION");
  const [title, setTitle] = useState("");
  const [audienceRole, setAudienceRole] = useState("");
  const [concern, setConcern] = useState("");
  const [goal, setGoal] = useState("");
  const [messages, setMessages] = useState<string[]>(["", ""]);
  const [difficulty, setDifficulty] = useState(3);
  const [timeSlot, setTimeSlot] = useState(30);
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<string>();
  const [error, setError] = useState<string>();

  function onFile(f: File | null) {
    setError(undefined);
    if (!f) return setFile(null);
    if (!/\.(pdf|pptx)$/i.test(f.name)) return setError("Upload a PDF or PPTX file.");
    if (f.size > MAX_BYTES) return setError("The deck must be 20 MB or smaller.");
    setFile(f);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!title.trim() || !audienceRole.trim()) return setError("Add a title and who will be in the room.");
    try {
      let deckKey: string | undefined;
      if (file) {
        setStep("Uploading your deck");
        // The app signs a short-lived S3 upload URL; the deck goes straight to the bucket.
        const upload = await api<{ key: string; url: string; contentType: string }>("/api/decks", {
          body: { fileName: file.name },
        });
        const put = await fetch(upload.url, {
          method: "PUT",
          body: file,
          headers: { "content-type": upload.contentType },
        });
        if (!put.ok) throw new Error("We could not upload your deck. Try again.");
        deckKey = upload.key;
      }

      setStep("Saving your brief");
      const r = await api<{ id: string }>("/api/rehearsals", {
        body: {
          title: title.trim(),
          type,
          audienceRole: audienceRole.trim(),
          concern: concern.trim() || undefined,
          goal: goal.trim() || undefined,
          keyMessages: messages.map((m) => m.trim()).filter(Boolean).slice(0, 5),
          difficulty,
          timeSlotMin: timeSlot,
          deckKey,
        },
      });

      setStep("Claude is preparing your audience");
      // The plan can take close to a minute. If this call is cut off, the plan still saves and
      // the rehearsal page waits for it.
      await api(`/api/rehearsals/${r.id}/plan`, { method: "POST" }).catch((err: Error) => {
        if (!/longer than usual/.test(err.message)) throw err;
      });
      router.push(`/rehearsals/${r.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setStep(undefined);
    }
  }

  const busy = !!step;

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>
            New <em>rehearsal</em>.
          </h1>
          <p className={styles.lead}>Tell us about the meeting. Claude builds your audience from this brief and your deck.</p>
        </div>
      </div>

      <form className={local.form} onSubmit={submit} noValidate>
        <fieldset className={local.fieldset} disabled={busy}>
          <legend className={styles.h2}>Meeting type</legend>
          <div className={local.types} role="radiogroup" aria-label="Meeting type">
            {TYPES.map(({ id, label, icon: Icon, hint }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={type === id}
                className={local.type}
                onClick={() => setType(id)}
              >
                <Icon size={22} aria-hidden="true" />
                <b>{label}</b>
                <span>{hint}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className={`${local.fieldset} ${styles.card}`} disabled={busy}>
          <legend className={local.legend}>The brief</legend>
          <div className={form.field}>
            <label className={form.label} htmlFor="r-title">Meeting title</label>
            <input id="r-title" className={`${form.input} ${local.input}`} placeholder="Q3 board review" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className={local.two}>
            <div className={form.field}>
              <label className={form.label} htmlFor="r-aud">Who is in the room</label>
              <input id="r-aud" className={`${form.input} ${local.input}`} placeholder="Client CFO" value={audienceRole} onChange={(e) => setAudienceRole(e.target.value)} />
            </div>
            <div className={form.field}>
              <label className={form.label} htmlFor="r-concern">Their main concern</label>
              <input id="r-concern" className={`${form.input} ${local.input}`} placeholder="Total cost over three years" value={concern} onChange={(e) => setConcern(e.target.value)} />
            </div>
          </div>
          <div className={form.field}>
            <label className={form.label} htmlFor="r-goal">Your goal for the meeting</label>
            <input id="r-goal" className={`${form.input} ${local.input}`} placeholder="Get budget approval for the pilot" value={goal} onChange={(e) => setGoal(e.target.value)} />
          </div>
          <div className={form.field}>
            <span className={form.label}>Key messages (up to 5)</span>
            <div className={local.messages}>
              {messages.map((m, i) => (
                <div key={i} className={local.messageRow}>
                  <input
                    aria-label={`Key message ${i + 1}`}
                    className={`${form.input} ${local.input}`}
                    placeholder={i === 0 ? "Payback in 14 months" : "Another message"}
                    value={m}
                    onChange={(e) => setMessages(messages.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  {messages.length > 1 && (
                    <button type="button" className={styles.ghostBtn} aria-label={`Remove key message ${i + 1}`} onClick={() => setMessages(messages.filter((_, j) => j !== i))}>
                      <X size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
              {messages.length < 5 && (
                <button type="button" className={styles.ghostBtn} onClick={() => setMessages([...messages, ""])} style={{ justifySelf: "start" }}>
                  + Add a message
                </button>
              )}
            </div>
          </div>
        </fieldset>

        <fieldset className={`${local.fieldset} ${styles.card}`} disabled={busy}>
          <legend className={local.legend}>Settings</legend>
          <div className={local.two}>
            <div className={form.field}>
              <label className={form.label} htmlFor="r-diff">
                <span>Difficulty</span>
                <span className={styles.mono}>{difficulty} / 5</span>
              </label>
              <input id="r-diff" type="range" min={1} max={5} value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))} className={local.range} />
              <span className={`${styles.small} ${styles.muted}`}>1 is friendly. 5 is sceptical and interrupts weak answers.</span>
            </div>
            <div className={form.field}>
              <label className={form.label} htmlFor="r-slot">Time slot</label>
              <select id="r-slot" className={`${form.input} ${local.input}`} value={timeSlot} onChange={(e) => setTimeSlot(Number(e.target.value))}>
                {[10, 15, 20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>{m} minutes</option>
                ))}
              </select>
            </div>
          </div>
          <div className={form.field}>
            <span className={form.label}>Deck or notes (optional)</span>
            <label className={local.drop}>
              <FilePlus size={22} aria-hidden="true" />
              <span>{file ? file.name : "Choose a PDF or PPTX, up to 20 MB"}</span>
              <input type="file" accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
        </fieldset>

        {error && <p className={styles.error} role="alert">{error}</p>}

        <div className={styles.row}>
          <button type="submit" className={`${styles.primaryBtn} ${styles.bigBtn}`} disabled={busy}>
            {busy ? step : "Prepare my audience"}
          </button>
          {busy && <span className={`${styles.small} ${styles.muted}`}>This takes about 20 seconds.</span>}
        </div>
      </form>
    </>
  );
}
