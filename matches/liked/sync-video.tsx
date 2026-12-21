"use client";

import { useEffect, useRef, useState } from "react";

const SEEN_KEY = "jodii:sync-seen"; // videos already opened once this session
const FIRST_LOAD_MS = 3000;

function seenVideos(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

// Full-screen player for a profile's sync video. The first time each video
// is opened it shows a 3 s "syncing" loader (the video loads behind it);
// after that the same video opens straight away. Pauses the card videos
// underneath; closes with ✕, Escape, or when the video ends.
export function SyncVideo({ src, onClose }: { src: string; onClose: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [loading, setLoading] = useState(() => !seenVideos().includes(src));

  useEffect(() => {
    document.querySelectorAll("video").forEach((v) => {
      if (v !== ref.current) v.pause();
    });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // first time: wait 3 s, then remember the video and play it
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => {
      try {
        sessionStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seenVideos(), src])]));
      } catch {
        /* still plays */
      }
      setLoading(false);
    }, FIRST_LOAD_MS);
    return () => clearTimeout(t);
  }, [loading, src]);

  useEffect(() => {
    if (!loading) void ref.current?.play().catch(() => {});
  }, [loading]);

  return (
    <div className="sync-video" role="dialog" aria-modal="true" aria-label="Sync video">
      <video
        ref={ref}
        src={src}
        playsInline
        preload="auto"
        controls={!loading}
        onEnded={onClose}
        style={{ visibility: loading ? "hidden" : "visible" }}
      />
      {!loading && (
        <span className="sync-watermark" aria-hidden="true">
          AIVIDBYVISIONMATRI
        </span>
      )}
      {loading && (
        <div className="sync-loader" role="status" aria-live="polite">
          <span className="sync-loader-rings" aria-hidden="true">
            <span />
            <span />
            <span className="sync-loader-heart">♥</span>
          </span>
          <p className="sync-loader-title">Syncing your story…</p>
          <p className="sync-loader-sub">உங்க ஜோடி கதை ரெடி ஆகுது</p>
        </div>
      )}
      <button type="button" className="sync-video-close" onClick={onClose} aria-label="Close video">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
