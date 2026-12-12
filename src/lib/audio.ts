"use client";

/*
  Browser audio for the live rehearsal.
  - Mic: an AudioWorklet downsamples to 16 kHz mono PCM16 and posts ~100 ms chunks.
  - Speaker: plays 24 kHz mono PCM16 chunks back to back and says whose audio is playing;
    stop() clears queued audio (barge-in).
*/

const WORKLET = `
class Pcm16Capture extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.target = options.processorOptions.targetRate;
    this.ratio = sampleRate / this.target;
    this.buffer = [];
    this.chunk = Math.round(this.target / 10);
    this.pos = 0;
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    for (; this.pos < input.length; this.pos += this.ratio) {
      this.buffer.push(input[Math.floor(this.pos)]);
    }
    this.pos -= input.length;
    while (this.buffer.length >= this.chunk) {
      const part = this.buffer.splice(0, this.chunk);
      const pcm = new Int16Array(part.length);
      let peak = 0;
      for (let i = 0; i < part.length; i++) {
        const s = Math.max(-1, Math.min(1, part[i]));
        pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        peak = Math.max(peak, Math.abs(s));
      }
      this.port.postMessage({ pcm: pcm.buffer, level: peak }, [pcm.buffer]);
    }
    return true;
  }
}
registerProcessor("pcm16-capture", Pcm16Capture);
`;

export function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(b64: string) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export class MicCapture {
  private ctx?: AudioContext;
  private stream?: MediaStream;
  private node?: AudioWorkletNode;

  async start(onChunk: (pcm: ArrayBuffer, level: number) => void) {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    this.ctx = new AudioContext();
    const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
    await this.ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.ctx, "pcm16-capture", { processorOptions: { targetRate: 16000 } });
    this.node.port.onmessage = (e) => onChunk(e.data.pcm as ArrayBuffer, e.data.level as number);
    src.connect(this.node);
  }

  setMuted(muted: boolean) {
    this.stream?.getAudioTracks().forEach((t) => (t.enabled = !muted));
  }

  async stop() {
    this.node?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    await this.ctx?.close().catch(() => undefined);
  }
}

export class PcmPlayer {
  private ctx = new AudioContext({ sampleRate: 24000 });
  private nextTime = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private timers = new Set<number>();
  private quiet = 0;
  private current: string | null = null;
  /**
   * Who is heard now: the speaker id sent with the audio (a panel has several people), or null
   * when nothing plays. It changes when a person's audio starts playing, not when it arrives.
   */
  onSpeaker?: (speaker: string | null) => void;

  async resume() {
    if (this.ctx.state === "suspended") await this.ctx.resume();
  }

  play(b64: string, speaker = "") {
    const pcm = new Int16Array(fromBase64(b64));
    if (!pcm.length) return;
    const buf = this.ctx.createBuffer(1, pcm.length, 24000);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 0x8000;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.ctx.destination);
    const at = Math.max(this.ctx.currentTime + 0.02, this.nextTime);
    src.start(at);
    this.nextTime = at + buf.duration;
    this.sources.add(src);
    window.clearTimeout(this.quiet);
    const t = window.setTimeout(() => {
      this.timers.delete(t);
      this.setSpeaker(speaker);
    }, Math.max(0, (at - this.ctx.currentTime) * 1000));
    this.timers.add(t);
    src.onended = () => {
      this.sources.delete(src);
      // A short gap between chunks is not silence; wait a moment before saying nobody speaks.
      if (this.sources.size === 0) this.quiet = window.setTimeout(() => this.sources.size === 0 && this.setSpeaker(null), 250);
    };
  }

  private setSpeaker(speaker: string | null) {
    if (speaker === this.current) return;
    this.current = speaker;
    this.onSpeaker?.(speaker);
  }

  /** Stop everything queued (the user started talking over the audience, or the floor moved). */
  stop() {
    this.timers.forEach((t) => window.clearTimeout(t));
    this.timers.clear();
    window.clearTimeout(this.quiet);
    this.sources.forEach((s) => {
      try {
        s.stop();
      } catch {
        // already stopped
      }
    });
    this.sources.clear();
    this.nextTime = 0;
    this.setSpeaker(null);
  }

  async close() {
    this.stop();
    await this.ctx.close().catch(() => undefined);
  }
}
