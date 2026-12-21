"use client";

import s from "./record-intro.module.css";

// Preparation on the live camera, before recording: a face guide and the
// 3-2-1 countdown. Recording starts only after the user taps "Start recording"
// and the countdown ends.

/** Face guide and countdown, over the camera image. */
export function CameraPreparation({ countdown }: { countdown: number | null }) {
  return (
    <div className={s.guideWrap}>
      <div className={s.faceGuide} aria-hidden="true" />
      {countdown != null ? (
        <div className={s.countdown} role="timer" aria-live="assertive">
          <span key={countdown} className={s.countNum}>
            {countdown}
          </span>
        </div>
      ) : (
        <p className={s.guideCaption}>Keep your face inside the oval.</p>
      )}
    </div>
  );
}

/** Short call to action above the camera's bottom edge. */
export function StartRecording({
  onStart,
  forName,
  forSomeoneElse,
}: {
  onStart: () => void;
  forName?: string;
  forSomeoneElse: boolean;
}) {
  return (
    <div className={`${s.startBlock} ${s.screenEnter}`}>
      <h1 className={s.startTitle}>Ready to record?</h1>
      <p className={s.startText}>Just speak naturally. We&rsquo;ll show you what to talk about.</p>
      {forSomeoneElse ? (
        <p className={s.startText}>{forName ? `${forName} should` : "The person this profile is for should"} be on camera.</p>
      ) : null}
      <button type="button" className={s.startButton} onClick={onStart}>
        <span className={s.startDot} aria-hidden="true" />
        Start recording
      </button>
    </div>
  );
}
