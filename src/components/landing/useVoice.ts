"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { VOICES, type VoiceId } from "./voices";

type Handlers = {
  /** Every frame while the clip plays: loudness (0 to 1), progress through the clip (0 to 1), and the current word. */
  onFrame?: (level: number, progress: number, word: number) => void;
  /** Once, when the clip ends, is stopped, or could not play. */
  onEnd?: () => void;
};

/* One voice at a time across the whole page. */
let stopCurrent: (() => void) | null = null;

export function playVoice(id: VoiceId, { onFrame, onEnd }: Handlers = {}) {
  stopCurrent?.();
  const voice = VOICES[id];
  const audio = new Audio(`/landing/voice/${id}.mp3`);
  let raf = 0;
  let over = false;

  const stop = () => {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf);
    audio.pause();
    if (stopCurrent === stop) stopCurrent = null;
    onEnd?.();
  };
  const tick = () => {
    if (over) return;
    const t = audio.currentTime;
    const level = voice.level[Math.min(voice.level.length - 1, Math.floor(t * 25))] ?? 0;
    onFrame?.(level, Math.min(1, t / voice.seconds), voice.words.findLastIndex((w) => t >= w));
    raf = requestAnimationFrame(tick);
  };
  audio.addEventListener("ended", stop);
  audio.play().then(() => (raf = requestAnimationFrame(tick)), stop);
  stopCurrent = stop;
  return stop;
}

/** A play and stop toggle. Stops when its component leaves the page. */
export function useVoice(handlers: Handlers = {}) {
  const [playing, setPlaying] = useState<VoiceId | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => () => stop.current?.(), []);

  const toggle = useCallback((id: VoiceId) => {
    const wasPlaying = stop.current;
    let mine: (() => void) | null = null;
    if (wasPlaying && stop.current && (stop.current as { id?: VoiceId }).id === id) {
      wasPlaying();
      return;
    }
    mine = playVoice(id, {
      onFrame: (...a) => latest.current.onFrame?.(...a),
      onEnd: () => {
        if (stop.current === mine) stop.current = null;
        setPlaying((p) => (p === id ? null : p));
        latest.current.onEnd?.();
      },
    });
    (mine as { id?: VoiceId }).id = id;
    stop.current = mine;
    setPlaying(id);
  }, []);

  return { playing, toggle };
}
