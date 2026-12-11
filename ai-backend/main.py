"""GRWU voice rehearsal agent for Amazon Bedrock AgentCore Runtime.

One WebSocket connection = one rehearsal session. The runtime session id is the GRWU
Session id (set by the app's start-session route when it signs the URL).

Storage (one S3 bucket, TRANSCRIPT_BUCKET):
  briefs/{sessionId}.json       written by the app before it signs the URL: rehearsal + plan
  transcripts/{sessionId}.json  written here when the call ends; the app scores it
The agent never touches the app's database.

Browser -> agent (JSON text frames):
  {"type": "audio", "data": "<base64 PCM16 mono 16 kHz>"}
  {"type": "end"}
Agent -> browser:
  {"type": "ready", "persona": {...}, "maxSec": 1800}
  {"type": "audio", "data": "<base64 PCM16 mono 24 kHz>"}
  {"type": "transcript", "role": "user" | "persona", "text": "..."}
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
import time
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

app = BedrockAgentCoreApp()
s3 = boto3.client("s3", region_name=REGION)
claude = AnthropicBedrockMantle(aws_region=REGION)

TYPE_LABEL = {"PRESENTATION": "presentation", "CUSTOMER_CALL": "customer call", "CLIENT_DRY_RUN": "client dry run"}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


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


def system_prompt(rehearsal: dict[str, Any], plan: dict[str, Any]) -> str:
    questions = "\n".join(f"- {q}" for q in plan.get("hardQuestions", []))
    return f"""{plan.get("personaPrompt", "")}

You are {plan.get("personaName", "the audience")}, {plan.get("personaRole", "")}, in a {TYPE_LABEL.get(rehearsal.get("type", ""), "meeting")} titled "{rehearsal.get("title", "")}".
The meeting has a {rehearsal.get("timeSlotMin", 30)}-minute slot. Difficulty: {rehearsal.get("difficulty", 3)} of 5.

What you know about their material:
{plan.get("deckSummary", "No deck was shared.")}

Hard questions you want answered during the meeting (ask them naturally, one at a time, when they fit):
{questions}

Rules:
- Stay in character the whole time. Never say you are an AI, a model, or a coach.
- This is a spoken conversation: reply in one to three short sentences.
- Ask one question at a time, then let them answer. Push back on vague answers.
- When an answer needs a sharp, specific follow-up, call the ask_claude tool and use its question.
- Do not give feedback or scores. That happens after the rehearsal."""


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


class Rehearsal:
    """Bridges one browser WebSocket and one BidiAgent, and records the transcript."""

    def __init__(self, websocket: Any, session_id: str):
        self.ws = websocket
        self.session_id = session_id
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
        # Inputs sent before any browser audio (the persona's opening cue).
        self.pending: list[Any] = []

    def elapsed(self) -> float:
        return round(time.monotonic() - self.t0, 2)

    async def send(self, payload: dict[str, Any]) -> None:
        async with self.send_lock:
            try:
                await self.ws.send_text(json.dumps(payload))
            except Exception:  # noqa: BLE001 - browser may already be gone
                self.done.set()

    # ---- Input stream: browser -> agent ----
    async def start(self, agent: BidiAgent) -> None:  # InputStream / OutputStream protocol
        return None

    async def stop(self) -> None:
        return None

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
        samples = array.array("h", pcm[: len(pcm) - len(pcm) % 2])
        if not samples:
            return
        rms = math.sqrt(sum(x * x for x in samples) / len(samples)) / 32768
        if rms > 0.02:  # speech, not room noise
            self.voiced_sec += len(samples) / 16000
            self.last_activity = time.monotonic()

    # ---- Output stream: agent -> browser ----
    async def on_output(self, event: BidiOutputEvent) -> None:
        if isinstance(event, BidiAudioDeltaEvent):
            await self.send({"type": "audio", "data": event.audio})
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
            self.turns.append({"role": role, "text": text, "startSec": start, "endSec": end})
            self.last_activity = time.monotonic()
            await self.send({"type": "transcript", "role": role, "text": text})
        elif isinstance(event, BidiBargeInEvent):
            await self.send({"type": "bargein"})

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
    def __init__(self, r: Rehearsal):
        self.r = r

    async def start(self, agent: BidiAgent) -> None:
        return None

    async def stop(self) -> None:
        return None

    def __call__(self, event: BidiOutputEvent):
        return self.r.on_output(event)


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

    r = Rehearsal(websocket, session_id)
    model = BedrockNovaSonicModel(
        model_id=SONIC_MODEL,
        region=REGION,
        audio={"input": {"sample_rate": 16000}, "output": {"sample_rate": 24000}},
        voice=plan.get("voice", "matthew"),
    )
    agent = BidiAgent(model=model, tools=[ask_claude], system_prompt=system_prompt(rehearsal, plan))

    await r.send(
        {
            "type": "ready",
            "persona": {"name": plan.get("personaName"), "role": plan.get("personaRole")},
            "maxSec": MAX_SESSION_SEC,
        }
    )

    # Let the persona open the meeting: the first input the agent reads is the opening cue.
    opening = plan.get("openingLine") or "Thanks for making the time. Shall we start?"
    # Nova Sonic answers text only once an audio input stream is open, so open it with silence first.
    r.pending.append(AudioDelta(format="pcm", source={"bytes": b"\x00" * 3200}))
    r.pending.append(f'(The meeting is starting. Open it by saying, in your own voice: "{opening}")')

    run_task = asyncio.create_task(agent.run(inputs=[_Input(r)], outputs=[_Output(r)]))
    watch_task = asyncio.create_task(r.watchdog())

    done_task = asyncio.create_task(r.done.wait())
    finished, _ = await asyncio.wait({run_task, done_task}, return_when=asyncio.FIRST_COMPLETED)
    if run_task in finished and run_task.exception():
        log.error("agent run failed: %s", run_task.exception())
        r.end_reason = "error"

    for task in (watch_task, done_task):
        task.cancel()
    try:
        await agent.stop()
    except Exception:  # noqa: BLE001
        log.exception("agent stop failed")
    run_task.cancel()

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
