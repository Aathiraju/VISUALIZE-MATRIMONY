"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { syncProfileId } from "@/lib/profile-id";
import { fetchJob, type Job, watchUrl } from "@/lib/video-job";

const POLL_MS = 5000;
const FILL_MS = 45_000; // the loader counts 0 → 100% over this long
const STEP_MS = FILL_MS / 100; // +1% per step

// Shown under the loader while the job runs (status from GET /api/jobs/{job_id}).
const STATUS_TEXT: Record<string, string> = {
  queued: "Getting started… · தயாராகுது…",
  scripting: "Writing your story… · உங்க கதையை எழுதுறோம்…",
  voicing: "Recording the Tamil voice… · குரல் பதிவு ஆகுது…",
};

// The intro video made by the backend for the saved profile: polls the job
// every 5 seconds behind a full-screen loader, then plays /watch/{job_id}.
export function JobVideo({
  jobId,
  nextHref,
  switcher,
  onJob,
}: {
  jobId: string;
  nextHref: string;
  /** The 2D / 3D switch, shown under the video, the loader and the error. */
  switcher?: ReactNode;
  /** Every job update (the screen reads its format and profile id). */
  onJob?: (job: Job) => void;
}) {
  const onJobRef = useRef(onJob);
  useEffect(() => {
    onJobRef.current = onJob;
  }, [onJob]);
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0); // bump to poll again after a failure
  // Shown percentage: +1% every 450 ms, so 100% after 45 s. It waits at 99%
  // if the video isn't ready yet, and runs quickly to 100% if it is early.
  const [shown, setShown] = useState(0);
  const done = job?.status === "succeeded";
  const doneRef = useRef(false);
  useEffect(() => {
    doneRef.current = done;
  }, [done]);
  useEffect(() => {
    const t = setInterval(() => {
      setShown((p) => {
        if (p >= 100) return 100;
        if (doneRef.current) return Math.min(100, p + 4); // ready early: finish quickly
        return Math.min(99, p + 1);
      });
    }, STEP_MS);
    return () => clearInterval(t);
  }, []);
  // Video ready: GET /api/profiles and keep the user's own profile id.
  useEffect(() => {
    if (!done) return;
    syncProfileId()
      .then((id) => console.log("[jodii] profile id", id))
      .catch((e) => console.warn("[jodii] /api/profiles failed", e));
  }, [done]);
  useEffect(() => {
    if (!done) return;
    const t = setInterval(() => setShown((p) => Math.min(100, p + 4)), 30);
    return () => clearInterval(t);
  }, [done]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      try {
        const data = await fetchJob(jobId);
        if (stopped) return;
        setOffline(false);
        setJob(data);
        onJobRef.current?.(data);
        if (data.status === "succeeded" || data.status === "failed") return; // done: stop polling
      } catch {
        if (stopped) return;
        setOffline(true); // keep trying
      }
      timer = setTimeout(tick, POLL_MS);
    }
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [jobId, attempt]);

  if (done && shown >= 100) {
    return (
      <>
        <div className={`job-video-frame${switcher ? " job-video-frame-sw" : ""}`}>
          <iframe
            src={watchUrl(jobId)}
            title={job.title ?? "Your intro video"}
            allow="autoplay; fullscreen"
            style={{ width: "100%", height: "100%", border: 0, display: "block" }}
          />
        </div>
        {switcher}
        <div className="cta-bar">
          <button type="button" className="btn-primary" onClick={() => router.push(nextHref)}>
            Continue
          </button>
        </div>
      </>
    );
  }

  if (job?.status === "failed") {
    return (
      <div className="job-loader" role="alert">
        <p className="job-loader-title">We couldn&apos;t make your video.</p>
        {job.error ? <p className="job-loader-status">{job.error}</p> : null}
        <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: "0 20px" }}
            onClick={() => {
              setJob(null);
              setAttempt((n) => n + 1);
            }}
          >
            Check again
          </button>
          <button type="button" className="btn-primary" style={{ padding: "0 20px" }} onClick={() => router.push(nextHref)}>
            Continue
          </button>
        </div>
      </div>
    );
  }

  const status = done ? "succeeded" : (job?.status ?? "queued");
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <div className="job-loader" aria-live="polite" aria-busy="true">
      <div
        className="job-ring"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={shown}
        aria-label="Making your intro video"
      >
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r={R} className="job-ring-track" />
          <circle
            cx="40"
            cy="40"
            r={R}
            className="job-ring-fill"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - shown / 100)}
          />
        </svg>
        <span className="job-ring-pct">{shown}%</span>
      </div>
      <p className="job-loader-title">Making your intro video</p>
      <p className="job-loader-status">{done ? "Almost there… · கிட்டத்தட்ட ரெடி…" : (STATUS_TEXT[status] ?? status)}</p>
      <p className="job-loader-meta">
        Status: <b>{status}</b>
      </p>
      {offline ? <p className="job-loader-meta">Reconnecting…</p> : null}
      {/* the 2D | 3D switch appears only once the video is ready (not while loading or on error) */}
    </div>
  );
}
