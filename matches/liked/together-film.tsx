"use client";

import { useEffect, useState } from "react";

import { startTogether, type TogetherState, togetherStatus, togetherWatchUrl } from "@/lib/together";

const POLL_MS = 3000;

const LABEL = { "2d": "2D", "3d": "3D" } as const;

// The merged film of the user (job A) and a match (job B), full screen. Both
// films are the same format, and that picks the film (3D: the together film,
// 2D: the couple film). GET /api/together/{a}/{b} first: a film already made
// plays at once; none yet -> POST /api/together starts it; then every 3 s:
// running -> loader, done -> play watch_url, failed -> error + Try again
// (which makes it again).
export function TogetherFilm({
  jobA,
  jobB,
  format,
  onClose,
}: {
  jobA: string;
  jobB: string;
  /** the films' format, for the loader text */
  format?: "2d" | "3d";
  onClose: () => void;
}) {
  const [st, setSt] = useState<TogetherState | null>(null); // null = starting
  const [attempt, setAttempt] = useState(0); // bump to make it again after a failure

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async (first: boolean) => {
      try {
        let s = await togetherStatus(jobA, jobB);
        // never made, or Try again: start it
        if (s.state === "none" || (first && attempt > 0)) s = await startTogether(jobA, jobB, attempt > 0);
        if (stopped) return;
        setSt(s);
        if (s.state === "done" || s.state === "failed") return;
      } catch {
        // network hiccup, or the films can't be merged (the POST answers why)
        if (first) {
          const s = await startTogether(jobA, jobB, attempt > 0).catch((): TogetherState => ({ state: "running" }));
          if (stopped) return;
          setSt(s);
          if (s.state === "done" || s.state === "failed") return;
        }
      }
      if (!stopped) timer = setTimeout(() => poll(false), POLL_MS);
    };
    setSt(null);
    void poll(true);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.querySelectorAll("video").forEach((v) => v.pause()); // card videos underneath
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [jobA, jobB, attempt, onClose]);

  const done = st?.state === "done";
  const failed = st?.state === "failed";

  return (
    <div className="sync-video" role="dialog" aria-modal="true" aria-label="Your film together">
      {done && (
        <iframe
          className="together-frame"
          src={togetherWatchUrl(st, jobA, jobB)}
          title="Your film together"
          allow="autoplay; fullscreen"
        />
      )}
      {!done && !failed && (
        <div className="sync-loader" role="status" aria-live="polite">
          <span className="sync-loader-rings" aria-hidden="true">
            <span />
            <span />
            <span className="sync-loader-heart">♥</span>
          </span>
          <p className="sync-loader-title">Making your {format ? `${LABEL[format]} ` : ""}film together…</p>
          <p className="sync-loader-sub">உங்க ஜோடி கதை ரெடி ஆகுது · about 1–2 minutes</p>
        </div>
      )}
      {failed && (
        <div className="sync-loader" role="alert">
          <p className="sync-loader-title">We couldn&apos;t make your film.</p>
          {st?.error ? <p className="sync-loader-sub">{st.error}</p> : null}
          <button type="button" className="btn-primary together-retry" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}
      <button type="button" className="sync-video-close" onClick={onClose} aria-label="Close">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
