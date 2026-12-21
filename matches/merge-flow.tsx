"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { type MatchJob } from "@/lib/together";
import {
  type FilmFormat,
  fetchJob,
  fetchProfileVideos,
  myProfileId,
  type MyVideo,
  readJobId,
  startFormatJob,
} from "@/lib/video-job";

import { SyncVideo } from "./liked/sync-video";
import { TogetherFilm } from "./liked/together-film";
import { MergeStyleSheet } from "./merge-style-sheet";

const LABEL: Record<FilmFormat, string> = { "2d": "2D", "3d": "3D" };
const POLL_MS = 4000;

type Step =
  | { kind: "pick" }
  | { kind: "warn"; format: FilmFormat } // the user has no video in this format: make one?
  | { kind: "making"; format: FilmFormat; jobId: string } // the user's new video is being made
  | { kind: "film"; format: FilmFormat; jobA: string; jobB: string }
  | { kind: "sample" };

// Merge with a match, in 2D or 3D:
//  1. pick 2D or 3D (only styles the match has a video in; both videos must match)
//  2. no video of my own in that style -> a warning offers to make it; it is
//     made and saved against my profile (my other video stays), then
//  3. the merged film of my video + theirs plays.
// Not signed up / no video of my own at all -> a sample merged video.
export type MergeTarget = {
  /** The match's name. */
  name: string;
  /** The match's video in each style they have. */
  videos: Partial<Record<FilmFormat, MatchJob>>;
  /** Style to start on (the video on the card). */
  initial?: FilmFormat;
  /** Played when the user has no video of their own. */
  sampleSrc: string;
};

export function MergeFlow({ name, videos, initial, sampleSrc, onClose }: MergeTarget & { onClose: () => void }) {
  const [step, setStep] = useState<Step>({ kind: "pick" });
  const [profileId, setProfileId] = useState<string | null>(null);
  // my videos per style; undefined = still loading
  const [mine, setMine] = useState<Partial<Record<FilmFormat, MyVideo>> | undefined>(undefined);

  useEffect(() => {
    let stopped = false;
    (async () => {
      const id = await myProfileId();
      if (stopped) return;
      if (!id) {
        // no profile on the backend: nothing to merge with, so the sample
        if (!readJobId()) setStep({ kind: "sample" });
        setMine({});
        return;
      }
      setProfileId(id);
      const v = await fetchProfileVideos(id).catch(() => ({}));
      if (!stopped) setMine(v);
    })();
    return () => {
      stopped = true;
    };
  }, []);

  const choose = (format: FilmFormat) => {
    const theirs = videos[format];
    if (!theirs) return;
    const my = mine?.[format];
    if (!my) {
      if (!profileId) setStep({ kind: "sample" });
      else setStep({ kind: "warn", format });
    } else if (my.status === "succeeded") {
      setStep({ kind: "film", format, jobA: my.job_id, jobB: theirs.job_id });
    } else {
      setStep({ kind: "making", format, jobId: my.job_id }); // made earlier, still running: wait for it
    }
  };

  const madeMine = useCallback(
    (format: FilmFormat, jobId: string) => {
      setMine((m) => ({ ...m, [format]: { job_id: jobId, status: "succeeded" } }));
      const theirs = videos[format];
      if (theirs) setStep({ kind: "film", format, jobA: jobId, jobB: theirs.job_id });
    },
    [videos],
  );
  const back = useCallback(() => setStep({ kind: "pick" }), []);

  if (step.kind === "sample") return <SyncVideo src={sampleSrc} onClose={onClose} />;
  if (step.kind === "film") return <TogetherFilm jobA={step.jobA} jobB={step.jobB} format={step.format} onClose={onClose} />;
  if (step.kind === "warn") {
    return (
      <MakeMineDialog
        format={step.format}
        name={name}
        have={(["2d", "3d"] as const).find((f) => f !== step.format && mine?.[f]) ?? null}
        onBack={back}
        onMake={async () => {
          const jobId = await startFormatJob(profileId!, step.format); // saved against my profile
          setStep({ kind: "making", format: step.format, jobId });
        }}
      />
    );
  }
  if (step.kind === "making") {
    const format = step.format;
    return (
      <MakingMine
        format={format}
        jobId={step.jobId}
        onDone={madeMine}
        onRetry={() => setStep({ kind: "warn", format })}
        onClose={onClose}
      />
    );
  }

  const unavailable: Partial<Record<FilmFormat, string>> = {};
  const notes: Partial<Record<FilmFormat, string>> = {};
  for (const f of ["2d", "3d"] as const) {
    if (!videos[f]) unavailable[f] = `${name} has no ${LABEL[f]} video`;
    else if (mine && profileId && !mine[f]) notes[f] = `You'll make your ${LABEL[f]} video first`;
  }
  return (
    <MergeStyleSheet
      name={name}
      initial={initial}
      unavailable={unavailable}
      notes={notes}
      loading={mine === undefined}
      onMake={choose}
      onClose={onClose}
    />
  );
}

/** Warning: merging in this style needs a video of my own in it. Make it? */
function MakeMineDialog({
  format,
  name,
  have,
  onBack,
  onMake,
}: {
  format: FilmFormat;
  name: string;
  /** the style the user already has a video in, if any */
  have: FilmFormat | null;
  onBack: () => void;
  onMake: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onBack();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onBack]);

  const label = LABEL[format];
  return (
    <div className="ic-backdrop" onClick={() => !busy && onBack()}>
      <div
        ref={ref}
        className="ic-sheet fs-sheet"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="mm-title"
        aria-describedby="mm-desc"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="merge-warn-icon" aria-hidden="true">
          !
        </span>
        <h2 id="mm-title" className="ic-title">
          You don&apos;t have a {label} video yet
        </h2>
        <p id="mm-desc" className="ic-desc">
          To merge in {label}, you both need a {label} video. {name} has one. We&apos;ll make your {label} video from the
          same story (about a minute){have ? `, and your ${LABEL[have]} video stays saved` : ""}. Then we&apos;ll make
          your film together.
        </p>
        {error ? (
          <p className="fs-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="fs-actions">
          <button type="button" className="btn-secondary" disabled={busy} onClick={onBack}>
            Not now
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await onMake();
              } catch (e) {
                setError((e as Error).message || "Couldn't start your video. Please try again.");
                setBusy(false);
              }
            }}
          >
            {busy ? "Starting…" : `Make my ${label} video`}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The user's new video being made: polls its job, then hands it on. */
function MakingMine({
  format,
  jobId,
  onDone,
  onRetry,
  onClose,
}: {
  format: FilmFormat;
  jobId: string;
  onDone: (format: FilmFormat, jobId: string) => void;
  /** the video failed: back to the warning, to make a new one */
  onRetry: () => void;
  onClose: () => void;
}) {
  const [pct, setPct] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const job = await fetchJob(jobId);
        if (stopped) return;
        if (job.status === "succeeded") return onDone(format, jobId);
        if (job.status === "failed") return setError(job.error || "We couldn't make your video.");
        setPct(job.progress_pct ?? 0);
      } catch {
        /* network hiccup: keep polling */
      }
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };
    setError(null);
    void tick();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [format, jobId, onDone, onClose]);

  return (
    <div className="sync-video" role="dialog" aria-modal="true" aria-label={`Making your ${LABEL[format]} video`}>
      <div className="sync-loader" role={error ? "alert" : "status"} aria-live="polite">
        {error ? (
          <>
            <p className="sync-loader-title">We couldn&apos;t make your {LABEL[format]} video.</p>
            <p className="sync-loader-sub">{error}</p>
            <button type="button" className="btn-primary together-retry" onClick={onRetry}>
              Try again
            </button>
          </>
        ) : (
          <>
            <span className="sync-loader-rings" aria-hidden="true">
              <span />
              <span />
              <span className="sync-loader-heart">{LABEL[format]}</span>
            </span>
            <p className="sync-loader-title">Making your {LABEL[format]} video… {pct > 0 ? `${pct}%` : ""}</p>
            <p className="sync-loader-sub">Then we&apos;ll merge it with theirs · about a minute</p>
          </>
        )}
      </div>
      <button type="button" className="sync-video-close" onClick={onClose} aria-label="Close">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
