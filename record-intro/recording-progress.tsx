"use client";

import type { CSSProperties, RefObject } from "react";

import { CloseIcon, MicIcon, MicOffIcon } from "./icons";
import s from "./record-intro.module.css";

type Props = {
  /** Recording or paused: show the timer and segment progress. */
  recording: boolean;
  paused: boolean;
  elapsedSec: number;
  totalSec: number;
  promptCount: number;
  promptIndex: number;
  promptMs: number;
  /** ms already spent on the current prompt, to sync the CSS fill. */
  offsetMs: number;
  /** Changes when the clock restarts (resume), so the current segment re-syncs. */
  syncKey: number | null;
  micLive: boolean;
  micMeterRef: RefObject<HTMLSpanElement | null>;
  onExit: () => void;
};

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

// Top of the camera screen: exit, recording time, microphone, prompt segments.
export function RecordingProgress({
  recording,
  paused,
  elapsedSec,
  totalSec,
  promptCount,
  promptIndex,
  promptMs,
  offsetMs,
  syncKey,
  micLive,
  micMeterRef,
  onExit,
}: Props) {
  return (
    <div className={`${s.topBar} ${paused ? s.isPaused : ""}`}>
      <div className={s.topRow}>
        <button type="button" className={s.iconButton} onClick={onExit} aria-label={recording ? "Exit recording" : "Close camera"}>
          <CloseIcon />
        </button>

        <div className={s.topCenter}>
          {recording ? (
            <span className={`${s.recPill} ${paused ? s.recPaused : ""}`}>
              <span className={s.recDot} aria-hidden="true" />
              <span aria-hidden="true">
                {mmss(elapsedSec)}
              </span>
              <span className={s.srOnly}>{paused ? "Recording paused" : "Recording"}</span>
            </span>
          ) : null}
        </div>

        <span
          ref={micMeterRef}
          className={`${s.mic} ${micLive ? "" : s.micOff}`}
          role="img"
          aria-label={micLive ? "Microphone is on" : "Microphone is off"}
        >
          {micLive ? <MicIcon size={18} /> : <MicOffIcon size={18} />}
          {micLive ? (
            <span className={s.micBars} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          ) : null}
        </span>
      </div>

      {recording ? (
        <div className={s.segments} aria-hidden="true">
          {Array.from({ length: promptCount }, (_, i) => (
            <span
              key={i === promptIndex ? `now-${i}-${syncKey}` : i}
              className={`${s.seg} ${i < promptIndex ? s.segDone : i === promptIndex ? s.segNow : ""}`}
              style={{ "--d": `${promptMs}ms`, "--delay": `-${Math.round(offsetMs)}ms` } as CSSProperties}
            >
              <span className={s.segFill} />
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
