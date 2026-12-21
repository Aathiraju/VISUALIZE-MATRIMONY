"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { type IntroLanguage, type IntroPrompt, RECORDING_CONFIG } from "@/lib/intro-prompts";

import { CameraPermissionError } from "./camera-permission-error";
import { CameraPreparation, StartRecording } from "./camera-preparation";
import s from "./record-intro.module.css";
import { RecordingProgress } from "./recording-progress";
import { RecordingPrompt } from "./recording-prompt";
import { useMicLevel } from "./use-mic-level";
import { useRecordingPrompts } from "./use-recording-prompts";
import { type RecordedTake, useVideoRecorder } from "./use-video-recorder";

type Props = {
  prompts: IntroPrompt[];
  lang: IntroLanguage;
  forName?: string;
  forSomeoneElse: boolean;
  onFinished: (take: RecordedTake) => void;
  onExit: () => void;
};

// Camera preparation → countdown → guided recording, on one live camera
// stream. Prompts advance on a fixed clock (never on speech), recording is one
// continuous take, and it stops on its own when the last prompt's time is up.
export function GuidedVideoRecorder({ prompts, lang, forName, forSomeoneElse, onFinished, onExit }: Props) {
  const [countdown, setCountdown] = useState<number | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const hiddenStopRef = useRef(false);
  const micMeterRef = useRef<HTMLSpanElement>(null);

  const handleFinished = useCallback(
    (take: RecordedTake) => {
      onFinished({ ...take, interrupted: take.interrupted || hiddenStopRef.current });
      hiddenStopRef.current = false;
    },
    [onFinished],
  );

  const rec = useVideoRecorder({ onFinished: handleFinished, maxDurationMs: RECORDING_CONFIG.maxDurationMs });
  const {
    status,
    error,
    startedAt,
    micLive,
    openCamera,
    startRecording,
    finishRecording,
    pauseRecording,
    resumeRecording,
    discardRecording,
  } = rec;
  const recording = status === "recording" || status === "paused";
  const paused = status === "paused";

  const clock = useRecordingPrompts({
    count: prompts.length,
    totalMs: RECORDING_CONFIG.maxDurationMs,
    promptMs: RECORDING_CONFIG.promptDurationMs,
    startedAt,
    paused,
    onComplete: finishRecording,
  });

  const primeMic = useMicLevel(rec.streamRef, micMeterRef, status === "ready" || recording);

  // Open the camera as soon as this screen appears. Recording waits for a tap.
  useEffect(() => {
    void openCamera();
  }, [openCamera]);

  // 3, 2, 1 → record.
  useEffect(() => {
    if (countdown == null) return;
    if (countdown === 0) {
      setCountdown(null);
      startRecording();
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c == null ? null : c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown, startRecording]);

  // Camera lost mid-countdown: drop the countdown.
  useEffect(() => {
    if (status === "error" || status === "idle") setCountdown(null);
  }, [status]);

  // App switched / screen locked: stop the countdown, or finish the take with what was recorded.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "hidden") return;
      setCountdown(null);
      if (status === "recording") {
        hiddenStopRef.current = true;
        finishRecording();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [finishRecording, status]);

  const onRecordButton = () => {
    if (status === "ready" && countdown == null) {
      primeMic(); // inside the tap, so iOS lets the level meter run
      setCountdown(RECORDING_CONFIG.countdownSeconds);
    } else if (countdown != null) {
      setCountdown(null);
    } else if (status === "recording") {
      finishRecording();
    }
  };

  const onClose = () => {
    if (recording) {
      pauseRecording(); // freezes video + prompts while the user decides
      setConfirmExit(true);
      return;
    }
    setCountdown(null);
    onExit();
  };

  const keepRecording = useCallback(() => {
    setConfirmExit(false);
    resumeRecording();
  }, [resumeRecording]);

  const discard = () => {
    setConfirmExit(false);
    discardRecording();
    onExit();
  };

  if (status === "error" && error) {
    return <CameraPermissionError kind={error} onRetry={openCamera} onBack={onExit} />;
  }

  const loading = status === "idle" || status === "requesting";
  const prompt = prompts[clock.index];
  const buttonLabel = recording ? "Finish" : countdown != null ? "Cancel" : "Start";
  const buttonAria = recording ? "Finish recording now" : countdown != null ? "Cancel countdown" : "Start recording";

  return (
    <main className={s.stage}>
      <div className={s.frame}>
        <video ref={rec.attachPreview} className={s.video} autoPlay playsInline muted aria-label="Your camera preview" />
        <div className={s.scrimTop} />
        <div className={s.scrimBottom} />

        {loading ? (
          <div className={s.center} role="status">
            <span className={s.spinner} aria-hidden="true" />
            <span>
              Opening your camera…
              <br />
              <span style={{ opacity: 0.7, fontSize: "0.8125rem" }}>If your browser asks, allow camera and microphone.</span>
            </span>
          </div>
        ) : null}

        {status === "ready" ? <CameraPreparation countdown={countdown} /> : null}

        <RecordingProgress
          recording={recording}
          paused={paused}
          elapsedSec={clock.elapsedSec}
          totalSec={Math.round(RECORDING_CONFIG.maxDurationMs / 1000)}
          promptCount={prompts.filter((p) => !p.closing).length}
          promptIndex={clock.index}
          promptMs={RECORDING_CONFIG.promptDurationMs}
          offsetMs={clock.offsetMs}
          syncKey={startedAt}
          micLive={micLive && !loading}
          micMeterRef={micMeterRef}
          onExit={onClose}
        />

        <div className={s.bottom}>
          {recording && prompt ? (
            <RecordingPrompt
              prompt={prompt}
              index={clock.index}
              count={prompts.length}
              lang={lang}
              promptMs={RECORDING_CONFIG.promptDurationMs}
              offsetMs={clock.offsetMs}
              syncKey={startedAt}
              paused={paused}
            />
          ) : status === "ready" && countdown == null ? (
            <StartRecording onStart={onRecordButton} forName={forName} forSomeoneElse={forSomeoneElse} />
          ) : null}

          {recording || countdown != null ? (
            <div className={s.controls}>
              <span className={s.controlSide} />
              <div>
                <button
                  type="button"
                  className={s.recordButton}
                  data-recording={recording}
                  onClick={onRecordButton}
                  disabled={paused}
                  aria-label={buttonAria}
                >
                  <span className={s.recordInner} />
                </button>
                <span className={s.recordLabel} aria-hidden="true">
                  {buttonLabel}
                </span>
              </div>
              <span className={s.controlSide} />
            </div>
          ) : null}
        </div>
      </div>

      {confirmExit ? <DiscardDialog onContinue={keepRecording} onDiscard={discard} /> : null}
    </main>
  );
}

function DiscardDialog({ onContinue, onDiscard }: { onContinue: () => void; onDiscard: () => void }) {
  const continueRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    continueRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onContinue();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onContinue]);

  return (
    <div className={s.dialogBackdrop}>
      <div className={s.dialog} role="alertdialog" aria-modal="true" aria-labelledby="ri-discard-title" aria-describedby="ri-discard-body">
        <h2 id="ri-discard-title" className={s.dialogTitle}>
          Discard this recording?
        </h2>
        <p id="ri-discard-body" className={s.dialogBody}>
          Your current recording will not be saved.
        </p>
        <button ref={continueRef} type="button" className="btn-primary" onClick={onContinue}>
          Continue recording
        </button>
        <button type="button" className={s.dangerButton} onClick={onDiscard}>
          Discard recording
        </button>
      </div>
    </div>
  );
}
