"use client";

import { useEffect, useRef, useState } from "react";

type Options = {
  /** Number of messages shown in turn (the last one stays on screen). */
  count: number;
  /** Recording stops by itself at this time. */
  totalMs: number;
  /** How long each prompt stays on screen. */
  promptMs: number;
  /** performance.now() when recording started (shifted by pauses); null when not recording. */
  startedAt: number | null;
  /** Recording is paused: freeze the clock. */
  paused: boolean;
  /** Called once when the maximum time is reached. */
  onComplete: () => void;
};

export type PromptClock = {
  /** Current prompt. */
  index: number;
  /** ms already spent on the current prompt when it appeared; used to sync CSS progress. */
  offsetMs: number;
  /** Whole seconds recorded. */
  elapsedSec: number;
};

const IDLE: PromptClock = { index: 0, offsetMs: 0, elapsedSec: 0 };

// The recording start time is the single source of truth: prompt index,
// elapsed time and the automatic stop are all derived from it, so they cannot
// drift apart. State changes only when the prompt or the shown second changes
// (about once a second); the per-prompt progress bars animate in CSS.
export function useRecordingPrompts({ count, totalMs, promptMs, startedAt, paused, onComplete }: Options): PromptClock {
  const [clock, setClock] = useState<PromptClock>(IDLE);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (startedAt == null) {
      setClock(IDLE);
      return;
    }
    if (paused) return;

    let done = false;
    let last = { index: -1, sec: -1 };

    const tick = () => {
      const elapsed = performance.now() - startedAt;
      const index = Math.min(count - 1, Math.max(0, Math.floor(elapsed / promptMs)));
      const sec = Math.min(Math.floor(totalMs / 1000), Math.max(0, Math.floor(elapsed / 1000)));
      if (index !== last.index || sec !== last.sec) {
        const offsetMs = index !== last.index ? Math.max(0, elapsed - index * promptMs) : undefined;
        last = { index, sec };
        setClock((prev) => ({
          index,
          offsetMs: offsetMs ?? prev.offsetMs,
          elapsedSec: sec,
        }));
      }
      if (elapsed >= totalMs && !done) {
        done = true;
        onCompleteRef.current();
      }
    };

    tick();
    // 100 ms keeps prompt switches within a frame or two of the 3 s mark.
    const interval = window.setInterval(tick, 100);
    // A precise timer for the end, in case intervals are throttled.
    const end = window.setTimeout(tick, Math.max(0, startedAt + totalMs - performance.now()));
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(end);
    };
  }, [count, totalMs, promptMs, startedAt, paused]);

  return clock;
}
