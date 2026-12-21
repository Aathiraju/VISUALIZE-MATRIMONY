"use client";

import { useCallback, useEffect, useState } from "react";

import { buildOnboardingPayload } from "@/lib/onboarding-payload";
import { type FilmFormat, fetchProfileVideos, type MyVideo } from "@/lib/video-job";

function readSaved(key: string): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
}

// Browser-facing URL of the backend (used for the watch page iframe).
const WATCH_BASE = process.env.NEXT_PUBLIC_ONBOARDING_API_BASE ?? "http://localhost:8000";
const POLL_MS = 3000;

type Job = {
  profile_id?: string | null;
  film_format?: FilmFormat | null;
  status: "queued" | "scripting" | "voicing" | "succeeded" | "failed";
  progress_pct: number | null;
  title?: string | null;
  error?: string | null;
};

const FORMATS: { id: FilmFormat; badge: string; title: string }[] = [
  { id: "2d", badge: "2D", title: "2D video" },
  { id: "3d", badge: "3D", title: "3D video" },
];

const STATUS_TEXT: Record<string, string> = {
  queued: "Getting started…",
  scripting: "Writing your story…",
  voicing: "Recording your Tamil voice…",
};

function readJobId(): string | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem("jodii:onboarding-response") ?? "{}");
    return saved?.job?.job_id ?? null;
  } catch {
    return null;
  }
}

export function VideoProgress() {
  const [jobId, setJobId] = useState<string | null | undefined>(undefined);
  const [job, setJob] = useState<Job | null>(null);
  const [networkError, setNetworkError] = useState(false);
  const [attempt, setAttempt] = useState(0); // bump to restart polling

  // This person's video in each format (both are kept). Only the ones they made are shown;
  // with both, a 2D | 3D switch picks which one plays.
  const [videos, setVideos] = useState<Partial<Record<FilmFormat, MyVideo>>>({});
  const [playing, setPlaying] = useState<FilmFormat | null>(null);

  useEffect(() => setJobId(readJobId()), []);

  const profileId = job?.profile_id ?? null;
  const ready = job?.status === "succeeded";
  useEffect(() => {
    if (!ready || !profileId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      const v = await fetchProfileVideos(profileId).catch(() => null);
      if (stopped) return;
      if (v) setVideos(v);
      // the other format still being made: look again shortly, so its button turns on when ready
      if (!v || Object.values(v).some((x) => x && x.status !== "succeeded")) timer = setTimeout(load, POLL_MS * 2);
    };
    void load();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [ready, profileId]);

  useEffect(() => {
    if (!jobId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    async function tick() {
      try {
        const res = await fetch(`/api/jobs?id=${encodeURIComponent(jobId!)}`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as Job;
        if (stopped) return;
        setNetworkError(false);
        setJob(data);
        if (data.status === "succeeded" || data.status === "failed") return; // stop checking
      } catch {
        if (stopped) return;
        setNetworkError(true); // transient — keep trying
      }
      timer = setTimeout(tick, POLL_MS);
    }
    void tick();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [jobId, attempt]);

  // A failed job stays failed, so "Try again" re-submits the saved answers,
  // stores the new job and restarts tracking.
  const retry = useCallback(async () => {
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildOnboardingPayload(readSaved("jodii:p3"))),
      });
      const body = await res.text();
      if (!res.ok) throw new Error(String(res.status));
      sessionStorage.setItem("jodii:onboarding-response", body);
      setJob(null);
      setJobId(readJobId());
      setAttempt((n) => n + 1);
    } catch {
      setNetworkError(true);
    }
  }, []);

  if (jobId === undefined) return null;
  if (jobId === null) return null; // no job (e.g. /done opened directly) — nothing to track

  if (job?.status === "succeeded") {
    const own: FilmFormat = job.film_format === "3d" ? "3d" : "2d";
    const shown = playing ?? own;
    const src = shown === own ? jobId : (videos[shown]?.job_id ?? jobId);
    const made = FORMATS.filter((f) => f.id === own || videos[f.id]);
    return (
      <>
        <iframe
          key={src}
          src={`${WATCH_BASE}/watch/${src}`}
          allow="autoplay"
          title={`Your ${shown === "3d" ? "3D" : "2D"} video`}
          style={{ width: "100%", aspectRatio: "9/16", border: 0, marginTop: 16 }}
        />
        {made.length > 1 ? (
          <div className="fs-row" role="radiogroup" aria-label="Video style" style={{ marginTop: 12, padding: 0 }}>
            {made.map((f) => {
              const on = shown === f.id;
              const busy = f.id !== own && videos[f.id]?.status !== "succeeded";
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`fs-opt${on ? " fs-opt-on" : ""}`}
                  disabled={busy}
                  onClick={() => setPlaying(f.id)}
                >
                  <span className={`ic-style-badge ic-style-${f.id} fs-badge`} aria-hidden="true">
                    {f.badge}
                  </span>
                  <span className="fs-body">
                    <span className="fs-title">{f.title}</span>
                    <span className="fs-text">{on ? "Playing now" : busy ? "Being made…" : "Tap to watch"}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </>
    );
  }

  if (job?.status === "failed") {
    return (
      <div role="alert" style={{ marginTop: 16 }}>
        <p style={{ color: "var(--color-error)" }}>
          {job.error || "We couldn't create your video."}
        </p>
        {networkError ? <p style={{ fontSize: "0.75rem" }}>Couldn't retry. Please try again.</p> : null}
        <button type="button" className="btn-primary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }

  const pct = Math.max(0, Math.min(100, job?.progress_pct ?? 0));
  return (
    <div style={{ marginTop: 16 }} aria-live="polite">
      <p>{STATUS_TEXT[job?.status ?? "queued"] ?? STATUS_TEXT.queued}</p>
      <div className="onb-progress-track">
        <div className="onb-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <p style={{ fontSize: "0.75rem" }}>{pct}%</p>
      {networkError ? <p style={{ fontSize: "0.75rem" }}>Reconnecting…</p> : null}
    </div>
  );
}
