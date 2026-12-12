"""GRWU voice rehearsal agent for Amazon Bedrock AgentCore Runtime.

One WebSocket connection = one rehearsal session. The runtime session id is the GRWU
Session id (set by the app's start-session route when it signs the URL).

Storage (one S3 bucket, TRANSCRIPT_BUCKET):
  briefs/{sessionId}.json       written by the app before it signs the URL: rehearsal + plan
  transcripts/{sessionId}.json  written here when the call ends; the app scores it
The agent never touches the app's database.

The audience: the plan's persona (id p1) and, for a meeting with several people, up to two
more from plan.panel (p2, p3), each with their own Nova Sonic voice. A voice is fixed for one
Nova connection, so one person speaks per connection. This agent moves the floor (the models
never do it themselves; asked to, they read tool calls out loud):
  - the user names someone else: that person answers at once;
  - the person speaking ends their turn by naming someone else: that person goes next;
  - the person speaking has asked ROTATE_AFTER questions: the next person hears the user's
    answer and replies, so everyone gets the floor.
A switch ends one connection and opens the next, with the meeting so far in its instructions.

Browser -> agent (JSON text frames):
  {"type": "audio", "data": "<base64 PCM16 mono 16 kHz>"}
  {"type": "end"}
Agent -> browser:
  {"type": "ready", "persona": {...}, "audience": [{"id", "name", "role"}], "maxSec": 1800}
  {"type": "audio", "data": "<base64 PCM16 mono 24 kHz>", "speaker": "p1"}
  {"type": "transcript", "role": "user" | "persona", "text": "...", "speaker": "p1"}  (speaker: persona lines only)
  {"type": "bargein"}
  {"type": "ended", "reason": "user" | "time" | "idle" | "error"}
"""

from __future__ import annotations

import array
import asyncio
import base64
import math
import json
import logging
import os
import re
import time
from collections import deque
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

import boto3
from botocore.exceptions import ClientError
from anthropic import AnthropicBedrockMantle, NotFoundError
from bedrock_agentcore.runtime import BedrockAgentCoreApp
from strands import tool
from strands.bidi.agent import BidiAgent
from strands.bidi.models import BedrockNovaSonicModel
from strands.bidi.types import (
    BidiAudioDeltaEvent,
    BidiBargeInEvent,
    BidiOutputEvent,
    BidiResponseStopEvent,
    BidiTranscriptBlockEvent,
    BidiTranscriptStartEvent,
)
from strands.bidi.types.media import AudioDelta

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("grwu-agent")

REGION = os.environ.get("AWS_REGION", "us-east-1")
SONIC_MODEL = os.environ.get("SONIC_MODEL_ID", "amazon.nova-2-5-sonic")
# Sonnet 5.5 is gated per account on Bedrock; fall back to Sonnet 5 until access is granted.
CLAUDE_MODELS = [m for m in (os.environ.get("CLAUDE_MODEL_ID", "anthropic.claude-sonnet-5-5"), "anthropic.claude-sonnet-5") if m]
TRANSCRIPT_BUCKET = os.environ.get("TRANSCRIPT_BUCKET", "")
MAX_SESSION_SEC = int(os.environ.get("MAX_SESSION_SEC", "1800"))
# A brief older than this cannot start a call (the signed URL lives 5 minutes).
BRIEF_MAX_AGE_SEC = int(os.environ.get("BRIEF_MAX_AGE_SEC", "900"))
IDLE_SEC = int(os.environ.get("IDLE_SEC", "120"))
# When the speaker turns to someone else, how long they may take to finish before the switch.
HANDOVER_WAIT_SEC = 6
# Questions one person asks before the next person takes the floor.
ROTATE_AFTER = 2
# This much steady speech means the user has started to answer.
ONSET_SEC = 0.4
# The user's last audio (100 ms chunks) replayed to the next speaker, so they hear the whole answer.
REPLAY_CHUNKS = 25
# A guard against the floor moving back and forth without end.
MAX_HANDOVERS = 60
# How much of the meeting so far (characters, most recent kept) the next speaker reads.
SO_FAR_CHARS = 12000

# The English voices of Nova 2 and 2.5 Sonic (the app picks them: src/lib/panel.ts).
VOICES = {"tiffany", "matthew", "amy", "olivia", "kiara", "arjun"}

app = BedrockAgentCoreApp()
s3 = boto3.client("s3", region_name=REGION)
claude = AnthropicBedrockMantle(aws_region=REGION)

TYPE_LABEL = {"PRESENTATION": "presentation", "CUSTOMER_CALL": "customer call", "CLIENT_DRY_RUN": "client dry run"}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


@dataclass(frozen=True)
class Member:
    """One person in the meeting, played by one Nova Sonic voice."""

    id: str
    name: str
    role: str
    voice: str
    prompt: str
    focus: str = ""

    @property
    def label(self) -> str:
        return f"{self.name} ({self.role})" if self.role else self.name


def audience(plan: dict[str, Any]) -> list[Member]:
    """The persona first, then the panel. Plans made before panels and voices still work."""
    lead_voice = plan.get("voice") if plan.get("voice") in VOICES else "matthew"
    people = [
        Member(
            id="p1",
            name=str(plan.get("personaName") or "the audience"),
            role=str(plan.get("personaRole") or ""),
            voice=lead_voice,
            prompt=str(plan.get("personaPrompt") or ""),
        )
    ]
    used = {lead_voice}
    for m in (plan.get("panel") or [])[:2]:
        if not isinstance(m, dict) or not m.get("name"):
            continue
        voice = m.get("voice") if m.get("voice") in VOICES and m.get("voice") not in used else next(iter(sorted(VOICES - used)), "matthew")
        used.add(voice)
        people.append(
            Member(
                id=f"p{len(people) + 1}",
                name=str(m["name"]),
                role=str(m.get("role") or ""),
                voice=voice,
                prompt=str(m.get("prompt") or ""),
                focus=str(m.get("focus") or ""),
            )
        )
    return people


def load_session(session_id: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """Rehearsal summary and plan from the brief the app wrote. Raises if it is missing or used."""
    if not session_id or "/" in session_id:
        raise ValueError("No session for this connection")
    try:
        obj = s3.get_object(Bucket=TRANSCRIPT_BUCKET, Key=f"briefs/{session_id}.json")
    except s3.exceptions.NoSuchKey as err:
        raise ValueError("No live session for this connection") from err
    brief = json.loads(obj["Body"].read())
    created = datetime.fromisoformat(str(brief.get("createdAt", "")).replace("Z", "+00:00"))
    if (datetime.now(timezone.utc) - created).total_seconds() > BRIEF_MAX_AGE_SEC:
        raise ValueError("This session has expired. Start a new rehearsal.")
    # One call per session: a saved transcript means the session already ran.
    try:
        s3.head_object(Bucket=TRANSCRIPT_BUCKET, Key=f"transcripts/{session_id}.json")
        raise ValueError("This session has already ended. Start a new rehearsal.")
    except ClientError as err:
        if err.response.get("Error", {}).get("Code") not in ("404", "NoSuchKey", "NotFound"):
            raise
    plan = brief.get("plan") or {}
    if isinstance(plan, str):
        plan = json.loads(plan)
    if not plan:
        raise ValueError("Rehearsal plan missing")
    return brief.get("rehearsal") or {}, plan


def system_prompt(rehearsal: dict[str, Any], plan: dict[str, Any], me: Member, people: list[Member], so_far: str = "") -> str:
    """Instructions for the person speaking now. so_far: the meeting until they took the floor."""
    questions = "\n".join(f"- {q}" for q in plan.get("hardQuestions", []))
    others = [m for m in people if m.id != me.id]

    room = ""
    asks = "Hard questions you want answered during the meeting (ask them naturally, one at a time, when they fit):"
    panel_rules = ""
    if others:
        room = "\nAlso in the meeting: " + "; ".join(
            m.label + (f", who cares about {m.focus}" if m.focus else "") for m in others
        ) + "."
        asks = "Hard questions the room wants answered (ask the ones that fit your role, naturally, one at a time):"
        names = " or ".join(m.name for m in others)
        panel_rules = f"""
- You are one of {len(people)} people in this meeting. Speak only as {me.name}. Never speak for {names}, and never say what they think.
- The others speak in their own turns. When the next question belongs to someone else's area, end your turn by turning to them by name (for example "{others[0].name}, anything to add on that?") and stop talking.
- If the user speaks to someone else, let that person answer."""

    history = f"\n\nThe meeting so far, most recent last:\n{so_far}" if so_far else ""

    return f"""{me.prompt}

You are {me.name}, {me.role}, in a {TYPE_LABEL.get(rehearsal.get("type", ""), "meeting")} titled "{rehearsal.get("title", "")}".{room}
The meeting has a {rehearsal.get("timeSlotMin", 30)}-minute slot. Difficulty: {rehearsal.get("difficulty", 3)} of 5.

What you know about their material:
{plan.get("deckSummary", "No deck was shared.")}

{asks}
{questions}{history}

Rules:
- Stay in character the whole time. Never say you are an AI, a model, or a coach.
- This is a spoken conversation: reply in one to three short sentences.
- Ask one question at a time, then let them answer. Push back on vague answers.
- When an answer needs a sharp, specific follow-up, call the ask_claude tool and use its question.
- Do not give feedback or scores. That happens after the rehearsal.
- Only say words you would say out loud in the meeting. Never read out brackets, notes, or instructions.{panel_rules}"""


@tool
async def ask_claude(topic: str, last_answer: str) -> str:
    """Get one sharp, specific follow-up question when the user's last answer was weak or vague.

    Args:
        topic: What the user was trying to answer.
        last_answer: The user's last answer, in their words.
    """

    def create(model: str):
        return claude.messages.create(
            model=model,
            max_tokens=400,
            output_config={"effort": "low"},
            system="You help a demanding meeting participant. Reply with ONE short follow-up question (max 25 words) that exposes the gap in the answer. No preamble.",
            messages=[{"role": "user", "content": f"Topic: {topic}\nTheir answer: {last_answer}"}],
        )

    def call() -> str:
        msg = None
        for model in CLAUDE_MODELS:
            try:
                msg = create(model)
                break
            except NotFoundError:
                continue
        if msg is None:
            return "Can you be more specific about that?"
        if msg.stop_reason == "refusal":
            return "Can you be more specific about that?"
        return next((b.text for b in msg.content if b.type == "text"), "Can you be more specific?").strip()

    try:
        return await asyncio.to_thread(call)
    except Exception:  # noqa: BLE001 - a failed helper must never break the live call
        log.exception("ask_claude failed")
        return "Can you be more specific about that?"


@dataclass(frozen=True)
class Switch:
    """A move of the floor to another person."""

    to: Member
    # Text that makes them speak at once, or None: they listen and answer the user.
    cue: str | None = None
    # Replay the user's last audio to them (they take over while the user is answering).
    replay: bool = False
    # Let the person speaking finish their response first.
    wait_turn: bool = False


def named(text: str, people: list[Member]) -> Member | None:
    """The person named last in the text, if any (first names, whole words, any case)."""
    best, at = None, -1
    for m in people:
        first = m.name.split()[0]
        for hit in re.finditer(rf"\b{re.escape(first)}\b", text, re.IGNORECASE):
            if hit.start() > at:
                best, at = m, hit.start()
    return best


def turned_to(text: str, people: list[Member]) -> Member | None:
    """Who the speaker turns to at the end of their turn: "Sam, anything to add?" or "..., Sam?"."""
    sentences = [x for x in re.split(r"(?<=[.?!])\s+", text.strip()) if x]
    if not sentences:
        return None
    last = sentences[-1]
    for m in people:
        first = re.escape(m.name.split()[0])
        if re.match(rf"^(?:so|and|now|okay|ok|well)?[\s,]*{first}\b", last, re.IGNORECASE) or re.search(
            rf",\s*{first}\s*[.?!]*$", last, re.IGNORECASE
        ):
            return m
    return None


class Rehearsal:
    """Bridges one browser WebSocket and the speaking person's BidiAgent, moves the floor, and records the transcript."""

    def __init__(self, websocket: Any, session_id: str, people: list[Member]):
        self.ws = websocket
        self.session_id = session_id
        self.people = people
        self.t0 = time.monotonic()
        self.started_at = now_iso()
        self.last_activity = time.monotonic()
        self.turns: list[dict[str, Any]] = []
        self.turn_starts: dict[str, float] = {}
        self.done = asyncio.Event()
        self.end_reason = "user"
        self.send_lock = asyncio.Lock()
        # Seconds of user speech since the last user transcript (simple energy-based voice activity).
        self.voiced_sec = 0.0
        # Inputs sent before any browser audio (a cue, or the user's replayed audio).
        self.pending: list[Any] = []

        # The floor: who speaks, how many turns they have had, and a pending move.
        self.speaker: Member = people[0]
        self.floor_turns = 0
        self.switch: Switch | None = None
        self.switch_set = asyncio.Event()
        # Set when the speaker's response ends, so a switch that waits does not cut them off.
        self.turn_over = asyncio.Event()
        self.handovers = 0
        self.last_spoke: dict[str, float] = {m.id: -1.0 for m in people}
        # The speaker is generating a response; their audio plays in the browser until about audio_until.
        self.responding = False
        self.audio_until = 0.0
        # The user's recent audio and how long they have been speaking without a pause.
        self.recent: deque[bytes] = deque(maxlen=REPLAY_CHUNKS)
        self.voiced_run = 0.0

    def elapsed(self) -> float:
        return round(time.monotonic() - self.t0, 2)

    async def send(self, payload: dict[str, Any]) -> None:
        async with self.send_lock:
            try:
                await self.ws.send_text(json.dumps(payload))
            except Exception:  # noqa: BLE001 - browser may already be gone
                self.done.set()

    def move(self, switch: Switch) -> bool:
        """Asks the loop to give the floor to someone else. False when a move is pending or not allowed."""
        if self.switch or switch.to.id == self.speaker.id or self.handovers >= MAX_HANDOVERS or self.done.is_set():
            return False
        self.switch = switch
        self.turn_over.clear()
        self.switch_set.set()
        return True

    def next_in_line(self) -> Member:
        """The person (other than the speaker) who has waited longest for the floor."""
        others = [m for m in self.people if m.id != self.speaker.id]
        return min(others, key=lambda m: self.last_spoke[m.id])

    def meeting_so_far(self) -> str:
        names = {m.id: m.label for m in self.people}
        lines = [
            f"{'User' if t['role'] == 'user' else names.get(t.get('speaker', ''), 'Audience')}: {t['text']}" for t in self.turns
        ]
        text = "\n".join(lines)
        if len(text) > SO_FAR_CHARS:
            text = text[-SO_FAR_CHARS:]
            text = text[text.find("\n") + 1 :]
        return text

    # ---- Input stream: browser -> agent ----
    async def next_input(self) -> Any:
        if self.pending:
            return self.pending.pop(0)
        while True:
            raw = await self.ws.receive_text()
            msg = json.loads(raw)
            kind = msg.get("type")
            if kind == "audio":
                pcm = base64.b64decode(msg["data"])
                self.track_voice(pcm)
                return AudioDelta(format="pcm", source={"bytes": pcm})
            if kind == "end":
                self.end_reason = "user"
                self.done.set()
                await asyncio.Future()  # park until the agent is stopped

    def track_voice(self, pcm: bytes) -> None:
        self.recent.append(pcm)
        samples = array.array("h", pcm[: len(pcm) - len(pcm) % 2])
        if not samples:
            return
        rms = math.sqrt(sum(x * x for x in samples) / len(samples)) / 32768
        seconds = len(samples) / 16000
        if rms > 0.02:  # speech, not room noise
            self.voiced_sec += seconds
            self.voiced_run += seconds
            self.last_activity = time.monotonic()
        else:
            self.voiced_run = 0.0
        # Rotation: the speaker has had their questions and the user starts to answer, after the
        # audience has finished (generation done, and its audio played out in the browser).
        if (
            len(self.people) > 1
            and self.floor_turns >= ROTATE_AFTER
            and self.voiced_run >= ONSET_SEC
            and not self.responding
            and time.monotonic() > self.audio_until + 0.3
        ):
            self.move(Switch(to=self.next_in_line(), replay=True))

    # ---- Output stream: agent -> browser ----
    async def on_output(self, event: BidiOutputEvent, member: Member) -> None:
        current = member.id == self.speaker.id
        if isinstance(event, BidiAudioDeltaEvent):
            if current:
                self.responding = True
                # Base64 of 16-bit samples at 24 kHz: how long the browser plays this chunk.
                self.audio_until = max(self.audio_until, time.monotonic()) + len(event.audio) * 3 / 4 / 48000
            await self.send({"type": "audio", "data": event.audio, "speaker": member.id})
        elif isinstance(event, BidiTranscriptStartEvent):
            self.turn_starts[event["content_id"]] = self.elapsed()
        elif isinstance(event, BidiTranscriptBlockEvent):
            role = "user" if event.role == "user" else "persona"
            text = event.transcript.strip()
            if not text:
                return
            start = self.turn_starts.pop(event.content_id, self.elapsed())
            end = self.elapsed()
            if role == "user":
                # Speaking time comes from the audio itself; transcript events arrive late.
                spoken = self.voiced_sec or max(0.0, end - start)
                start = round(max(0.0, end - spoken), 2)
                self.voiced_sec = 0.0
            turn: dict[str, Any] = {"role": role, "text": text, "startSec": start, "endSec": end}
            message: dict[str, Any] = {"type": "transcript", "role": role, "text": text}
            if role == "persona":
                turn |= {"speaker": member.id, "name": member.name}
                message["speaker"] = member.id
            self.turns.append(turn)
            self.last_activity = time.monotonic()
            await self.send(message)
            if len(self.people) > 1:
                await self.follow(role, text, member, current)
        elif isinstance(event, BidiBargeInEvent):
            if current:
                self.responding = False
            await self.send({"type": "bargein"})
        elif isinstance(event, BidiResponseStopEvent):
            if current:
                self.responding = False
                self.turn_over.set()

    async def follow(self, role: str, text: str, member: Member, current: bool) -> None:
        """Moves the floor after a line, when the line calls for it."""
        if role == "user":
            # The user named someone else: they answer now, and the speaker's reply is cut.
            who = named(text, self.people)
            if who and who.id != self.speaker.id:
                cue = f'(The user just said to you, {who.name}: "{text}". Answer as {who.name}, in one to three short sentences.)'
                if self.move(Switch(to=who, cue=cue)):
                    await self.send({"type": "bargein"})
        elif current:
            self.floor_turns += 1
            self.last_spoke[member.id] = self.elapsed()
            # The speaker turned to someone else: that person goes next, once the speaker is done.
            who = turned_to(text, [m for m in self.people if m.id != member.id])
            if who:
                cue = f"({member.name} just turned to you. Speak now as {who.name}, in one to three short sentences.)"
                self.move(Switch(to=who, cue=cue, wait_turn=True))

    async def watchdog(self) -> None:
        while not self.done.is_set():
            await asyncio.sleep(1)
            if self.elapsed() >= MAX_SESSION_SEC:
                self.end_reason = "time"
                self.done.set()
            elif time.monotonic() - self.last_activity >= IDLE_SEC:
                self.end_reason = "idle"
                self.done.set()

    def save(self) -> str:
        key = f"transcripts/{self.session_id}.json"
        body = {
            "sessionId": self.session_id,
            "startedAt": self.started_at,
            "endedAt": now_iso(),
            "durationSec": int(self.elapsed()),
            "endReason": self.end_reason,
            "audience": [{"id": m.id, "name": m.name, "role": m.role} for m in self.people],
            "turns": self.turns,
        }
        # The app reads this file and scores the session (POST /api/sessions/{id}/finish).
        s3.put_object(Bucket=TRANSCRIPT_BUCKET, Key=key, Body=json.dumps(body).encode(), ContentType="application/json")
        return key


class _Input:
    def __init__(self, r: Rehearsal):
        self.r = r

    async def start(self, agent: BidiAgent) -> None:
        return None

    async def stop(self) -> None:
        return None

    def __call__(self):
        return self.r.next_input()


class _Output:
    """Output for one speaker's agent: every event it makes is tagged with that speaker."""

    def __init__(self, r: Rehearsal, member: Member):
        self.r = r
        self.member = member

    async def start(self, agent: BidiAgent) -> None:
        return None

    async def stop(self) -> None:
        return None

    def __call__(self, event: BidiOutputEvent):
        return self.r.on_output(event, self.member)


def make_agent(r: Rehearsal, rehearsal: dict[str, Any], plan: dict[str, Any], me: Member, so_far: str) -> BidiAgent:
    model = BedrockNovaSonicModel(
        model_id=SONIC_MODEL,
        region=REGION,
        audio={"input": {"sample_rate": 16000}, "output": {"sample_rate": 24000}},
        voice=me.voice,
    )
    return BidiAgent(model=model, tools=[ask_claude], system_prompt=system_prompt(rehearsal, plan, me, r.people, so_far))


async def stop_agent(agent: BidiAgent, run_task: asyncio.Task) -> None:
    """Ends one speaker's connection and waits until its tasks (and its WebSocket reader) are gone."""
    try:
        await agent.stop()
    except Exception:  # noqa: BLE001
        log.exception("agent stop failed")
    run_task.cancel()
    try:
        await asyncio.wait_for(asyncio.gather(run_task, return_exceptions=True), timeout=5)
    except Exception:  # noqa: BLE001
        log.warning("agent task did not stop in time")


@app.websocket
async def websocket_handler(websocket, context):
    await websocket.accept()
    session_id = getattr(context, "session_id", None) or ""
    log.info("connection for session %s", session_id)

    try:
        rehearsal, plan = await asyncio.to_thread(load_session, session_id)
    except Exception as err:  # noqa: BLE001
        log.warning("refused session %s: %s", session_id, err)
        await websocket.send_text(json.dumps({"type": "ended", "reason": "error", "message": str(err)}))
        await websocket.close()
        return

    people = audience(plan)
    r = Rehearsal(websocket, session_id, people)

    await r.send(
        {
            "type": "ready",
            "persona": {"name": plan.get("personaName"), "role": plan.get("personaRole")},
            "audience": [{"id": m.id, "name": m.name, "role": m.role} for m in people],
            "maxSec": MAX_SESSION_SEC,
        }
    )

    # Nova Sonic answers text only once an audio input stream is open, so a cue follows silence.
    silence = AudioDelta(format="pcm", source={"bytes": b"\x00" * 3200})
    # The persona opens the meeting: the first input the agent reads is the opening cue.
    opening = plan.get("openingLine") or "Thanks for making the time. Shall we start?"
    r.pending = [silence, f'(The meeting is starting. Open it by saying, in your own voice: "{opening}")']
    so_far = ""
    watch_task = asyncio.create_task(r.watchdog())

    # One connection per speaker. The loop ends with the call; a move of the floor starts the next pass.
    while True:
        me = r.speaker
        try:
            agent = make_agent(r, rehearsal, plan, me, so_far)
        except Exception:  # noqa: BLE001
            log.exception("could not start the agent for %s", me.id)
            r.end_reason = "error"
            break
        run_task = asyncio.create_task(agent.run(inputs=[_Input(r)], outputs=[_Output(r, me)]))
        done_task = asyncio.create_task(r.done.wait())
        move_task = asyncio.create_task(r.switch_set.wait())

        finished, _ = await asyncio.wait({run_task, done_task, move_task}, return_when=asyncio.FIRST_COMPLETED)
        if run_task in finished:
            if run_task.exception():
                log.error("agent run failed: %s", run_task.exception())
                r.end_reason = "error"
            r.done.set()
        elif move_task in finished and r.switch and r.switch.wait_turn and not r.done.is_set():
            # Let the speaker finish their turn, then switch.
            try:
                await asyncio.wait_for(r.turn_over.wait(), timeout=HANDOVER_WAIT_SEC)
            except TimeoutError:
                pass

        for task in (done_task, move_task):
            task.cancel()
        await stop_agent(agent, run_task)

        sw = r.switch
        if r.done.is_set() or sw is None:
            break
        log.info("floor %s -> %s (%s)", me.id, sw.to.id, "cue" if sw.cue else "listen")
        so_far = r.meeting_so_far()
        r.pending = [AudioDelta(format="pcm", source={"bytes": b}) for b in r.recent] if sw.replay else []
        if sw.cue:
            r.pending += [silence, sw.cue]
        r.recent.clear()
        r.speaker = sw.to
        r.floor_turns = 0
        r.responding = False
        r.switch = None
        r.switch_set.clear()
        r.handovers += 1

    watch_task.cancel()

    try:
        key = await asyncio.to_thread(r.save)
        log.info("saved %s (%d turns)", key, len(r.turns))
    except Exception:  # noqa: BLE001
        log.exception("saving transcript failed")

    await r.send({"type": "ended", "reason": r.end_reason})
    try:
        await websocket.close()
    except Exception:  # noqa: BLE001
        pass


if __name__ == "__main__":
    app.run(log_level="info")
