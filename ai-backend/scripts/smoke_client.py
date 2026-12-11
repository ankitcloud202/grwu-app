"""Smoke test for the deployed GRWU voice agent.

Streams a 16 kHz mono WAV to the agent over a SigV4-presigned WebSocket, prints transcripts,
counts persona audio, then ends the session.

  AWS_PROFILE=<profile> uv run python scripts/smoke_client.py <runtime-arn> <session-id> <file.wav>

The session must have a fresh brief at briefs/<session-id>.json in the bucket (the app writes
one when you start a rehearsal), and no transcript yet.
"""

import asyncio
import base64
import json
import sys
import wave

import websockets
from bedrock_agentcore.runtime import AgentCoreRuntimeClient


async def main(runtime_arn: str, session_id: str, wav_path: str) -> None:
    url = AgentCoreRuntimeClient(region="us-east-1").generate_presigned_url(
        runtime_arn=runtime_arn, session_id=session_id, endpoint_name="DEFAULT", expires=300
    )
    with wave.open(wav_path, "rb") as w:
        assert w.getframerate() == 16000 and w.getnchannels() == 1 and w.getsampwidth() == 2, "need 16 kHz mono PCM16"
        pcm = w.readframes(w.getnframes())

    audio_chunks = 0
    async with websockets.connect(url, max_size=None) as ws:

        async def reader():
            nonlocal audio_chunks
            async for raw in ws:
                msg = json.loads(raw)
                if msg["type"] == "audio":
                    audio_chunks += 1
                else:
                    print("<-", msg)
                    if msg["type"] == "ended":
                        return

        task = asyncio.create_task(reader())
        chunk = 3200  # 100 ms of 16 kHz PCM16
        silence = base64.b64encode(b"\x00" * chunk).decode()
        for _ in range(80):  # 8 s of room silence (like an open mic) while the persona opens
            await ws.send(json.dumps({"type": "audio", "data": silence}))
            await asyncio.sleep(0.1)
        for i in range(0, len(pcm), chunk):
            await ws.send(json.dumps({"type": "audio", "data": base64.b64encode(pcm[i : i + chunk]).decode()}))
            await asyncio.sleep(0.1)
        for _ in range(80):  # 8 s of silence so the persona can answer
            await ws.send(json.dumps({"type": "audio", "data": silence}))
            await asyncio.sleep(0.1)
        await ws.send(json.dumps({"type": "end"}))
        await asyncio.wait_for(task, timeout=60)
    print(f"persona audio chunks received: {audio_chunks}")


if __name__ == "__main__":
    asyncio.run(main(*sys.argv[1:4]))
