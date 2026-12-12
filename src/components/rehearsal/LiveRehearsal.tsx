"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CircleNotch,
  ClosedCaptioning,
  Microphone,
  MicrophoneSlash,
  NotePencil,
  PhoneDisconnect,
  VideoCamera,
  VideoCameraSlash,
} from "@phosphor-icons/react";
import { LogoMark } from "@/components/brand/Logo";
import { useProfile } from "@/components/auth/UserMenu";
import { backend, rows } from "@/lib/backend";
import { api, parsePlan, REHEARSAL_COLS, type Plan, type Rehearsal } from "@/lib/data";
import { MicCapture, PcmPlayer, toBase64 } from "@/lib/audio";
import { COACH_NAME, countFillers, countWords } from "@/lib/coach";
import { audienceOf } from "@/lib/panel";
import styles from "./live.module.css";

/*
  The live rehearsal, laid out like a video call (Google Meet, Microsoft Teams).
  - Lobby: your preview tile with mic and camera toggles, who is in the room, Join now.
  - Call: the audience tile, the coach (the GRWU parrot) and your own tile. The coach listens,
    takes notes and writes the feedback after. Captions show what is said.
  The camera is optional and stays in the browser: no frame is sent anywhere or saved.
  A meeting with several people has one tile each (src/lib/panel.ts). The agent tags audio and
  captions with the speaker's id (p1, p2, p3), and the tile of whoever is heard lights up.
*/

type Line = { role: "user" | "persona"; text: string; at: number; speaker?: string };
type Point = { x: number; y: number };
type Phase = "lobby" | "connecting" | "live" | "ending" | "error";
type Stats = { userSec: number; personaSec: number; floorSec: number };

const TALK_LEVEL = 0.06; // mic peak that counts as speech
const CHUNK_SEC = 0.1; // the mic sends 100 ms chunks (src/lib/audio.ts)
const CAPTION_SEC = 14; // a caption stays up this long
const END_WAIT_MS = 25_000; // after End, wait this long for the agent's "ended", then go on anyway
const NO_STATS: Stats = { userSec: 0, personaSec: 0, floorSec: 0 };

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "?";

/* A direction of length 1 from a to b, for the coach's eyes; null when there is nowhere to look. */
function towards(a?: Point, b?: Point): Point | null {
  if (!a || !b) return null;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  return d < 1 ? null : { x: dx / d, y: dy / d };
}

/* One calm line from the coach. Pace and fillers use the same rules as the feedback. */
function coachNote(phase: Phase, s: Stats, words: number, fillers: number, audience: string) {
  if (phase === "connecting") return "Getting ready to take notes.";
  if (phase === "ending") return "Writing your feedback.";
  const minutes = s.userSec / 60;
  if (s.floorSec >= 75) return `Pause and check in with ${audience}.`;
  if (s.userSec >= 20 && words / minutes > 170) return "A touch fast. Let each point land.";
  if (s.userSec >= 60 && fillers / minutes > 6) return "Try a short pause instead of a filler.";
  return "Listening and taking notes.";
}

type TileProps = {
  /** Names the tile for the coach's eyes: p1 to p3, "coach" or "you". */
  tileId: string;
  label: string;
  detail?: string;
  speaking?: boolean;
  muted?: boolean;
  className?: string;
  children: ReactNode;
};

function Tile({ tileId, label, detail, speaking, muted, className, children }: TileProps) {
  return (
    <figure className={`${styles.tile} ${className ?? ""}`} data-tile={tileId} data-speaking={speaking || undefined}>
      <div className={styles.media}>{children}</div>
      {muted ? (
        <span className={`${styles.badge} ${styles.badgeMuted}`} role="img" aria-label="Muted">
          <MicrophoneSlash size={14} weight="bold" aria-hidden="true" />
        </span>
      ) : (
        speaking && (
          <span className={styles.badge} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )
      )}
      <figcaption className={styles.nameTag}>
        <span>{label}</span>
        {detail && <span className={styles.detail}>{detail}</span>}
      </figcaption>
    </figure>
  );
}

function SelfVideo({ stream }: { stream: MediaStream }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current;
    if (v && v.srcObject !== stream) v.srcObject = stream;
  }, [stream]);
  return <video ref={video} className={styles.video} autoPlay playsInline muted />;
}

export function LiveRehearsal() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const profile = useProfile();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [title, setTitle] = useState("");
  const [phase, setPhase] = useState<Phase>("lobby");
  const [error, setError] = useState<string>();
  const [lines, setLines] = useState<Line[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [captions, setCaptions] = useState(true);
  // Who in the audience is heard now (p1 to p3), or null.
  const [speaker, setSpeaker] = useState<string | null>(null);
  // Tile centres on screen, so the coach can look at whoever speaks.
  const [centers, setCenters] = useState<Record<string, Point>>({});
  const [micLevel, setMicLevel] = useState(0);
  const [camera, setCamera] = useState<MediaStream | null>(null);
  const [cameraNote, setCameraNote] = useState<string>();
  const [stats, setStats] = useState<Stats>(NO_STATS);

  const ws = useRef<WebSocket | null>(null);
  const mic = useRef<MicCapture | null>(null);
  const player = useRef<PcmPlayer | null>(null);
  const sessionId = useRef<string | null>(null);
  const endTimer = useRef(0);
  // Counted in the audio callbacks, copied to state once a second.
  const clock = useRef(0);
  const userSec = useRef(0);
  const personaSec = useRef(0);
  // Seconds you have spoken since the audience last spoke.
  const floorSec = useRef(0);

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
    const t = window.setInterval(() => {
      clock.current += 1;
      setSeconds(clock.current);
      setStats({ userSec: userSec.current, personaSec: personaSec.current, floorSec: floorSec.current });
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  // A camera stream stops when it is replaced, turned off, or the page goes away.
  useEffect(() => () => camera?.getTracks().forEach((t) => t.stop()), [camera]);

  // Next.js keeps hidden pages mounted (React Activity). When this page is hidden, stop the
  // audio and camera and reset, so coming back always starts in the lobby.
  useLayoutEffect(
    () => () => {
      void cleanup();
      window.clearTimeout(endTimer.current);
      sessionId.current = null;
      clock.current = 0;
      userSec.current = 0;
      personaSec.current = 0;
      floorSec.current = 0;
      setPhase("lobby");
      setError(undefined);
      setLines([]);
      setSeconds(0);
      setMuted(false);
      setSpeaker(null);
      setMicLevel(0);
      setCamera(null);
      setStats(NO_STATS);
    },
    [],
  );

  // Measures where each tile sits whenever the room or a tile changes size. Tiles are watched
  // too, so a tile that appears (the plan loads, a panel member joins the grid) is measured.
  const watchStage = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const watched = new WeakSet<Element>();
    const ro = new ResizeObserver(() => {
      const next: Record<string, Point> = {};
      el.querySelectorAll<HTMLElement>("[data-tile]").forEach((tile) => {
        if (!watched.has(tile)) {
          watched.add(tile);
          ro.observe(tile);
        }
        const b = tile.getBoundingClientRect();
        next[tile.dataset.tile ?? ""] = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      });
      setCenters(next);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  async function cleanup() {
    await mic.current?.stop();
    await player.current?.close();
    mic.current = null;
    player.current = null;
    if (ws.current && ws.current.readyState <= WebSocket.OPEN) ws.current.close();
    ws.current = null;
  }

  async function toggleCamera() {
    setCameraNote(undefined);
    if (camera) return setCamera(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      setCamera(stream);
    } catch {
      setCameraNote("The camera is blocked. You can rehearse without it.");
    }
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    mic.current?.setMuted(next);
  }

  async function join() {
    setError(undefined);
    setLines([]);
    setSeconds(0);
    setStats(NO_STATS);
    clock.current = 0;
    userSec.current = 0;
    personaSec.current = 0;
    floorSec.current = 0;
    setPhase("connecting");
    try {
      player.current = new PcmPlayer();
      player.current.onSpeaker = setSpeaker;
      await player.current.resume();

      // Ask for the microphone first, so a blocked mic does not use up a session.
      mic.current = new MicCapture();
      await mic.current.start((pcm, level) => {
        setMicLevel(level);
        if (level > TALK_LEVEL) {
          userSec.current += CHUNK_SEC;
          floorSec.current += CHUNK_SEC;
        }
        const socket = ws.current;
        if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "audio", data: toBase64(pcm) }));
      });
      if (muted) mic.current.setMuted(true);

      const s = await api<{ sessionId: string; url: string }>(`/api/rehearsals/${id}/sessions`, { method: "POST" });
      sessionId.current = s.sessionId;

      const socket = new WebSocket(s.url);
      ws.current = socket;
      socket.onmessage = (ev) => {
        const msg = JSON.parse(ev.data as string);
        if (msg.type === "ready") setPhase("live");
        else if (msg.type === "audio") {
          // An agent from before panels sends no speaker: that is the persona, p1.
          player.current?.play(msg.data, msg.speaker || "p1");
          // Base64 of 16-bit samples at 24 kHz.
          personaSec.current += (msg.data.length * 3) / 4 / 2 / 24000;
          floorSec.current = 0;
        } else if (msg.type === "bargein") player.current?.stop();
        else if (msg.type === "transcript")
          setLines((l) => [...l, { role: msg.role, text: msg.text, at: clock.current, speaker: msg.speaker || "p1" }]);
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
    window.clearTimeout(endTimer.current);
    void mic.current?.stop();
    if (reason === "error") {
      setError(message ?? "The rehearsal stopped because of an error.");
      setPhase("error");
      return;
    }
    setPhase("ending");
    const done = sessionId.current;
    if (!done) return;
    // The agent saved the transcript before it said "ended". Start the scoring now; the
    // feedback page waits for the result (and starts the scoring itself if this call is lost).
    void api(`/api/sessions/${done}/finish`, { method: "POST" }).catch(() => undefined);
    router.push(`/sessions/${done}`);
  }

  function end() {
    // Still connecting: leave and go back to the lobby.
    if (phase === "connecting") {
      sessionId.current = null;
      void cleanup();
      setPhase("lobby");
      return;
    }
    setPhase("ending");
    ws.current?.send(JSON.stringify({ type: "end" }));
    void mic.current?.stop();
    endTimer.current = window.setTimeout(() => finish("user"), END_WAIT_MS);
  }

  const audience = audienceOf(plan);
  const nameOf = (id?: string) => audience.find((p) => p.id === id)?.name ?? audience[0].name;
  const audienceName = audience.length > 1 ? "the room" : audience[0].name;
  const me = profile?.name?.trim() || profile?.email?.split("@")[0] || "You";
  const inCall = phase === "connecting" || phase === "live" || phase === "ending";
  const userTalking = phase === "live" && !muted && micLevel > TALK_LEVEL;

  const userText = lines
    .filter((l) => l.role === "user")
    .map((l) => l.text)
    .join(" ");
  const words = countWords(userText);
  const fillers = countFillers(userText);
  const pace = stats.userSec >= 20 ? Math.round(words / (stats.userSec / 60)) : null;
  const talked = stats.userSec + stats.personaSec;
  const share = talked > 0 ? Math.round((stats.userSec / talked) * 100) : null;
  const note = coachNote(phase, stats, words, fillers, audienceName);
  const shown = captions ? lines.filter((l) => seconds - l.at < CAPTION_SEC).slice(-2) : [];
  const gaze = phase === "live" ? towards(centers.coach, centers[speaker ?? "you"]) : null;

  const selfMedia = camera ? (
    <SelfVideo stream={camera} />
  ) : (
    <span className={styles.avatar} data-tone="self" style={{ "--level": userTalking ? micLevel : 0 } as CSSProperties}>
      {initials(me)}
    </span>
  );

  const micButton = (
    <button
      type="button"
      className={styles.ctl}
      data-off={muted || undefined}
      onClick={toggleMute}
      aria-pressed={muted}
      aria-label={muted ? "Unmute" : "Mute"}
      title={muted ? "Unmute" : "Mute"}
    >
      {muted ? <MicrophoneSlash size={20} aria-hidden="true" /> : <Microphone size={20} aria-hidden="true" />}
    </button>
  );

  const cameraButton = (
    <button
      type="button"
      className={styles.ctl}
      onClick={toggleCamera}
      aria-pressed={!!camera}
      aria-label={camera ? "Turn camera off" : "Turn camera on"}
      title={camera ? "Turn camera off" : "Turn camera on"}
    >
      {camera ? <VideoCamera size={20} aria-hidden="true" /> : <VideoCameraSlash size={20} aria-hidden="true" />}
    </button>
  );

  return (
    <div className={styles.page} data-call={inCall || undefined}>
      <header className={styles.top}>
        {inCall ? (
          <p className={styles.title}>{title}</p>
        ) : (
          <Link className={styles.back} href={`/rehearsals/${id}`}>
            <ArrowLeft size={16} aria-hidden="true" />
            {title || "Back"}
          </Link>
        )}
        {phase === "live" && (
          <span className={styles.timer}>
            <span className={styles.liveDot} />
            {fmt(seconds)}
          </span>
        )}
      </header>

      {!inCall ? (
        <main className={styles.lobby}>
          <div className={styles.preview}>
            <Tile tileId="you" label={`${me} (You)`} muted={muted}>
              {selfMedia}
            </Tile>
            <div className={styles.previewBar}>
              {micButton}
              {cameraButton}
            </div>
            {cameraNote && <p className={styles.note}>{cameraNote}</p>}
          </div>

          <section className={styles.join} aria-labelledby="join-title">
            <p className={styles.eyebrow}>Rehearsal</p>
            <h1 id="join-title" className={styles.joinTitle}>
              Ready to <em>join</em>?
            </h1>
            <ul className={styles.people} aria-label="In the room">
              {audience.map((p) => (
                <li key={p.id}>
                  <span className={styles.avatarSm}>{initials(p.name)}</span>
                  <span>
                    <b>{p.name}</b>
                    {p.role && <span>{p.role}</span>}
                  </span>
                </li>
              ))}
              <li>
                <LogoMark size={40} variant="onDark" animated={false} />
                <span>
                  <b>{COACH_NAME}</b>
                  <span>Your coach. Takes notes and gives feedback after.</span>
                </span>
              </li>
            </ul>
            {error && (
              <p className={styles.alert} role="alert">
                {error}
              </p>
            )}
            <button type="button" className={styles.joinBtn} onClick={join} disabled={!plan}>
              {phase === "error" ? "Try again" : "Join now"}
            </button>
            <p className={styles.small}>
              {audience[0].name} opens the meeting.
              {audience.length > 1 && " Speak to anyone by name and they answer."} Speak as you would on the day. You can interrupt at any time.
            </p>
            <p className={styles.small}>The transcript is saved for your feedback. Audio and video are not stored.</p>
          </section>
        </main>
      ) : (
        <main className={styles.stage} ref={watchStage}>
          <div className={styles.audience} data-count={audience.length}>
            {audience.map((p) => (
              <Tile key={p.id} tileId={p.id} label={p.name} detail={p.role} speaking={phase === "live" && speaker === p.id}>
                <span className={styles.avatar} data-tone="sky" data-waiting={phase === "connecting" || undefined}>
                  {initials(p.name)}
                </span>
                {phase === "connecting" && <span className={styles.tileStatus}>Joining…</span>}
              </Tile>
            ))}
            <div className={styles.captions} aria-live="polite">
              {shown.map((l, i) => (
                <p key={`${l.at}-${i}`}>
                  <b>{l.role === "user" ? me : nameOf(l.speaker)}</b>
                  {l.text}
                </p>
              ))}
            </div>
          </div>

          <div className={styles.side}>
            <Tile tileId="coach" label={COACH_NAME} detail="Coach" className={styles.coachTile}>
              <div className={styles.coach}>
                <LogoMark size={64} variant="onDark" animated={phase === "ending"} gaze={gaze} className={styles.coachFace} />
                <p className={styles.coachNote}>
                  <NotePencil size={14} aria-hidden="true" />
                  {note}
                </p>
                {pace !== null && (
                  <dl className={styles.coachStats}>
                    <div>
                      <dt>Pace</dt>
                      <dd>{pace}</dd>
                    </div>
                    <div>
                      <dt>Fillers</dt>
                      <dd>{fillers}</dd>
                    </div>
                    {share !== null && (
                      <div>
                        <dt>You</dt>
                        <dd>{share}%</dd>
                      </div>
                    )}
                  </dl>
                )}
              </div>
            </Tile>
            <Tile tileId="you" label={`${me} (You)`} muted={muted} speaking={userTalking}>
              {selfMedia}
            </Tile>
          </div>

          {phase === "ending" && (
            <p className={styles.saving} role="status">
              <CircleNotch size={16} className={styles.spin} aria-hidden="true" />
              Saving your rehearsal…
            </p>
          )}
        </main>
      )}

      {inCall && (
        <footer className={styles.controls}>
          {micButton}
          {cameraButton}
          <button
            type="button"
            className={styles.ctl}
            data-on={captions || undefined}
            onClick={() => setCaptions((c) => !c)}
            aria-pressed={captions}
            aria-label="Captions"
            title={captions ? "Turn captions off" : "Turn captions on"}
          >
            <ClosedCaptioning size={20} aria-hidden="true" />
          </button>
          <button type="button" className={styles.end} onClick={end} disabled={phase === "ending"}>
            <PhoneDisconnect size={20} weight="fill" aria-hidden="true" />
            <span className={styles.endLong}>{phase === "connecting" ? "Leave" : "End and get feedback"}</span>
            <span className={styles.endShort}>{phase === "connecting" ? "Leave" : "End"}</span>
          </button>
        </footer>
      )}
    </div>
  );
}
