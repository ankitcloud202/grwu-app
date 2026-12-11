"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CircleNotch, Microphone, MicrophoneSlash, PhoneDisconnect } from "@phosphor-icons/react";
import { HeroArt } from "@/components/home/HeroArt";
import { LiquidGlass } from "@/components/brand/LiquidGlass";
import { backend, rows } from "@/lib/backend";
import { api, parsePlan, REHEARSAL_COLS, type Plan, type Rehearsal } from "@/lib/data";
import { MicCapture, PcmPlayer, toBase64 } from "@/lib/audio";
import styles from "./live.module.css";

type Line = { role: "user" | "persona"; text: string };
type Phase = "intro" | "connecting" | "live" | "ending" | "ended" | "error";

const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function LiveRehearsal() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [title, setTitle] = useState("");
  const [phase, setPhase] = useState<Phase>("intro");
  const [error, setError] = useState<string>();
  const [lines, setLines] = useState<Line[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [personaSpeaking, setPersonaSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const ws = useRef<WebSocket | null>(null);
  const mic = useRef<MicCapture | null>(null);
  const player = useRef<PcmPlayer | null>(null);
  const sessionId = useRef<string | null>(null);
  const transcriptBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      const data = rows<Rehearsal | null>(
        await backend().from("rehearsals").select(REHEARSAL_COLS).eq("id", id).maybeSingle(),
      );
      if (!data) return setError("Rehearsal not found.");
      setTitle(data.title);
      setPlan(parsePlan(data.plan));
    })().catch(() => setError("Could not load the rehearsal."));
  }, [id]);

  useEffect(() => {
    if (phase !== "live") return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  useEffect(() => {
    const box = transcriptBox.current;
    box?.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  }, [lines]);

  // Next.js keeps hidden pages mounted (React Activity). When this page is hidden, stop the
  // audio and reset, so coming back always starts at the intro, not a finished session.
  useLayoutEffect(
    () => () => {
      void cleanup();
      sessionId.current = null;
      setPhase("intro");
      setError(undefined);
      setLines([]);
      setSeconds(0);
      setMuted(false);
      setPersonaSpeaking(false);
      setMicLevel(0);
    },
    [],
  );

  async function cleanup() {
    await mic.current?.stop();
    await player.current?.close();
    mic.current = null;
    player.current = null;
    if (ws.current && ws.current.readyState <= WebSocket.OPEN) ws.current.close();
    ws.current = null;
  }

  async function start() {
    setError(undefined);
    setPhase("connecting");
    try {
      player.current = new PcmPlayer();
      player.current.onLevel = setPersonaSpeaking;
      await player.current.resume();

      // Ask for the microphone first, so a blocked mic does not use up a session.
      mic.current = new MicCapture();
      await mic.current.start((pcm, level) => {
        setMicLevel(level);
        const socket = ws.current;
        if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "audio", data: toBase64(pcm) }));
      });

      const s = await api<{ sessionId: string; url: string }>(`/api/rehearsals/${id}/sessions`, { method: "POST" });
      sessionId.current = s.sessionId;

      const socket = new WebSocket(s.url);
      ws.current = socket;
      socket.onmessage = (ev) => {
        const msg = JSON.parse(ev.data as string);
        if (msg.type === "ready") setPhase("live");
        else if (msg.type === "audio") player.current?.play(msg.data);
        else if (msg.type === "bargein") player.current?.stop();
        else if (msg.type === "transcript") setLines((l) => [...l, { role: msg.role, text: msg.text }]);
        else if (msg.type === "ended") finish(msg.reason, msg.message);
      };
      socket.onerror = () => {
        setError("The connection to your audience dropped.");
        setPhase("error");
      };
      socket.onclose = () => {
        if (sessionId.current) setPhase((p) => (p === "live" || p === "connecting" ? "ending" : p));
      };
      await new Promise<void>((resolve, reject) => {
        socket.onopen = () => resolve();
        setTimeout(() => reject(new Error("Could not reach your audience. Try again.")), 15000);
      });

    } catch (e) {
      await cleanup();
      const msg = e instanceof Error ? e.message : "Could not start the rehearsal.";
      setError(/Permission|NotAllowed/i.test(msg) ? "GRWU needs your microphone. Allow it in the browser, then try again." : msg);
      setPhase("error");
    }
  }

  function finish(reason?: string, message?: string) {
    void mic.current?.stop();
    if (reason === "error") {
      setError(message ?? "The rehearsal stopped because of an error.");
      setPhase("error");
      return;
    }
    setPhase("ended");
    const done = sessionId.current;
    if (!done) return;
    // The agent saved the transcript before it said "ended". Start the scoring now; the
    // feedback page waits for the result (and starts the scoring itself if this call is lost).
    void api(`/api/sessions/${done}/finish`, { method: "POST" }).catch(() => undefined);
    router.push(`/sessions/${done}`);
  }

  function end() {
    setPhase("ending");
    ws.current?.send(JSON.stringify({ type: "end" }));
    void mic.current?.stop();
  }

  function toggleMute() {
    setMuted((m) => {
      mic.current?.setMuted(!m);
      return !m;
    });
  }

  const userTalking = micLevel > 0.06 && !muted;

  return (
    <div className={styles.page}>
      <HeroArt className={styles.art} />
      <div className={styles.scrim} aria-hidden="true" />

      <header className={styles.top}>
        <Link className={styles.back} href={`/rehearsals/${id}`}>
          <ArrowLeft size={16} aria-hidden="true" />
          {title || "Back"}
        </Link>
        {phase === "live" && (
          <span className={styles.timer}>
            <span className={styles.liveDot} />
            {fmtTime(seconds)}
          </span>
        )}
      </header>

      <main className={styles.stage}>
        <div className={`${styles.persona} ${personaSpeaking ? styles.speaking : ""} ${phase === "connecting" || phase === "ending" ? styles.waiting : ""}`}>
          <div className={styles.bars} aria-hidden="true">
            <i /><i /><i /><i />
          </div>
          <h1 className={styles.name}>{plan?.personaName ?? "Your audience"}</h1>
          <p className={styles.role}>{plan?.personaRole}</p>
        </div>

        {phase === "intro" && (
          <div className={styles.panel}>
            <LiquidGlass />
            <p>
              You will talk out loud with {plan?.personaName ?? "your audience"}. Speak as you would in the real meeting. You can interrupt at any time.
            </p>
            <p className={styles.small}>
              Your microphone is used only during the rehearsal. The transcript is saved for your feedback; audio is not stored.
            </p>
            <button type="button" className={styles.start} onClick={start} disabled={!plan}>
              <Microphone size={18} weight="fill" aria-hidden="true" />
              Start rehearsal
            </button>
          </div>
        )}

        {(phase === "connecting" || phase === "ending") && (
          <p className={styles.status} role="status">
            <CircleNotch size={16} className={styles.spin} aria-hidden="true" />
            {phase === "connecting" ? "Connecting your audience…" : "Saving your rehearsal…"}
          </p>
        )}
        {phase === "error" && (
          <div className={styles.panel}>
            <LiquidGlass />
            <p role="alert">{error}</p>
            <button type="button" className={styles.start} onClick={() => setPhase("intro")}>Try again</button>
          </div>
        )}

        {(phase === "live" || phase === "ending") && (
          <div className={styles.transcript}>
            <LiquidGlass />
            <div ref={transcriptBox} className={styles.scroll} aria-live="polite">
              {lines.length === 0 && <p className={styles.small}>{plan?.personaName} is about to open the meeting…</p>}
              {lines.slice(-6).map((l, i) => (
                <p key={i} className={l.role === "user" ? styles.you : styles.them}>
                  <span className={styles.who}>{l.role === "user" ? "You" : plan?.personaName}</span>
                  {l.text}
                </p>
              ))}
            </div>
          </div>
        )}
      </main>

      {phase === "live" && (
        <footer className={styles.controls}>
          <button type="button" className={`${styles.round} ${muted ? styles.roundOn : ""}`} onClick={toggleMute} aria-pressed={muted} aria-label={muted ? "Unmute" : "Mute"}>
            <LiquidGlass bezel={12} strength={20} />
            {muted ? <MicrophoneSlash size={22} aria-hidden="true" /> : <Microphone size={22} aria-hidden="true" />}
            {userTalking && <span className={styles.talkRing} aria-hidden="true" />}
          </button>
          <button type="button" className={styles.endBtn} onClick={end}>
            <PhoneDisconnect size={20} weight="fill" aria-hidden="true" />
            End and get feedback
          </button>
        </footer>
      )}
    </div>
  );
}
