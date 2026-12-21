"use client";

import { useEffect, useRef, useState } from "react";
import { BrandWordmark } from "@/app/ui/brand-wordmark";

import { PauseIcon, PlayIcon } from "./icons";
import s from "./record-intro.module.css";

type Props = {
  url: string;
  /** Measured while recording: used until (or instead of) the file's own duration. */
  durationMs: number;
  interrupted: boolean;
  submitting: boolean;
  submitError: string | null;
  onConfirm: () => void;
  onRetake: () => void;
};

const mmss = (sec: number) => {
  const v = Math.max(0, Math.round(sec));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

// Review the take before anything leaves the device. Nothing uploads until
// "Add to my profile"; "Record again" goes straight back to the camera.
export function VideoPreview({ url, durationMs, interrupted, submitting, submitError, onConfirm, onRetake }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fixingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationMs / 1000);

  // MediaRecorder WebM files have no duration in their header (reported as
  // Infinity). Seeking far ahead makes the browser compute it; then rewind.
  // The same rewind also paints the first frame on iOS.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onMeta = () => {
      if (Number.isFinite(v.duration) && v.duration > 0) {
        setDuration(v.duration);
        v.currentTime = 0.001;
      } else {
        fixingRef.current = true;
        v.currentTime = 1e7;
      }
    };
    const onDurationChange = () => {
      if (Number.isFinite(v.duration) && v.duration > 0) {
        setDuration(v.duration);
        if (fixingRef.current) {
          fixingRef.current = false;
          v.currentTime = 0.001;
        }
      }
    };
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("durationchange", onDurationChange);
    return () => {
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("durationchange", onDurationChange);
    };
  }, [url]);

  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      if (v.ended || v.currentTime >= duration - 0.05) v.currentTime = 0;
      void v.play().catch(() => setPlaying(false));
    } else {
      v.pause();
    }
  };

  const seek = (value: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = value;
    setCurrent(value);
  };

  return (
    <div className={`${s.page} ri-root`}>
      <header className="onb-header">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <BrandWordmark className={s.logo} />
      </header>

      <main className={`screen ${s.screenEnter}`} style={{ paddingBottom: 176 }}>
        <h1 className={s.title} style={{ marginTop: 24 }}>
          Your introduction is ready!
        </h1>
        <p className={s.lead}>Take a moment to review your video before adding it to your profile.</p>

        {interrupted ? (
          <p className={s.warning} role="status">
            The recording stopped early because the camera was interrupted. You can keep this video or record again.
          </p>
        ) : null}

        <div className={s.player}>
          <video
            ref={videoRef}
            className={s.playerVideo}
            src={url}
            playsInline
            preload="metadata"
            onClick={toggle}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onTimeUpdate={(e) => {
              if (!fixingRef.current) setCurrent(e.currentTarget.currentTime);
            }}
            aria-label="Your recorded introduction"
          />

          {!playing ? (
            <button type="button" className={s.playOverlay} onClick={toggle} aria-label="Play video">
              <span className={s.playBig}>
                <PlayIcon size={28} />
              </span>
            </button>
          ) : null}

          <div className={s.playerBar}>
            <button type="button" className={s.playButton} onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <input
              type="range"
              className={s.seek}
              min={0}
              max={Math.max(duration, 0.1)}
              step={0.1}
              value={Math.min(current, duration)}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Seek"
              aria-valuetext={`${mmss(current)} of ${mmss(duration)}`}
            />
            <span className={s.time}>
              {mmss(current)} / {mmss(duration)}
            </span>
          </div>
        </div>

        {submitError ? (
          <p role="alert" className={s.warning}>
            {submitError}
          </p>
        ) : null}
      </main>

      <div className="cta-bar">
        <div className={s.ctaRow}>
          <button type="button" className="btn-secondary" onClick={onRetake} disabled={submitting}>
            Record again
          </button>
          <button type="button" className="btn-primary" onClick={onConfirm} disabled={submitting}>
            {submitting ? "Adding…" : "Add to my profile"}
          </button>
        </div>
      </div>
    </div>
  );
}
