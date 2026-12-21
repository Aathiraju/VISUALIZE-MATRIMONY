"use client";

import { useEffect, useRef, useState } from "react";

import { type FilmFormat, readFormatJobs, startFormatJob } from "@/lib/video-job";

const FORMATS: { id: FilmFormat; badge: string; title: string; text: string }[] = [
  { id: "2d", badge: "2D", title: "2D video", text: "Illustrated, light and quick" },
  { id: "3d", badge: "3D", title: "3D video", text: "Lifelike 3D characters" },
];

const LABEL: Record<FilmFormat, string> = { "2d": "2D", "3d": "3D" };

// 2D | 3D switch under the intro video. The playing format is highlighted.
// Picking the other one plays it if this person already has it; otherwise a
// popup asks to make it, then the new video's progress is shown.
export function FormatSwitch({
  current,
  profileId,
  onSwitch,
}: {
  /** Format of the video on screen (null until the job has loaded). */
  current: FilmFormat | null;
  profileId: string | null;
  onSwitch: (jobId: string) => void;
}) {
  const [ask, setAsk] = useState<FilmFormat | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pick(format: FilmFormat) {
    if (format === current) return;
    const known = readFormatJobs()[format];
    if (known) {
      onSwitch(known);
      return;
    }
    setError(null);
    setAsk(format);
  }

  async function make() {
    if (!ask || !profileId) return;
    setBusy(true);
    setError(null);
    try {
      const jobId = await startFormatJob(profileId, ask);
      setAsk(null);
      onSwitch(jobId);
    } catch (e) {
      setError((e as Error).message || "Couldn't start the video. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="fs-row" role="radiogroup" aria-label="Video style">
        {FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={current === f.id}
            className={`fs-opt${current === f.id ? " fs-opt-on" : ""}`}
            disabled={!current || !profileId}
            onClick={() => pick(f.id)}
          >
            <span className={`ic-style-badge ic-style-${f.id} fs-badge`} aria-hidden="true">
              {f.badge}
            </span>
            <span className="fs-body">
              <span className="fs-title">{f.title}</span>
              <span className="fs-text">{current === f.id ? "Playing now" : f.text}</span>
            </span>
          </button>
        ))}
      </div>
      {ask ? (
        <MakeFormatDialog
          format={ask}
          from={current}
          busy={busy}
          error={error}
          onYes={make}
          onClose={() => !busy && setAsk(null)}
        />
      ) : null}
    </>
  );
}

function MakeFormatDialog({
  format,
  from,
  busy,
  error,
  onYes,
  onClose,
}: {
  format: FilmFormat;
  from: FilmFormat | null;
  busy: boolean;
  error: string | null;
  onYes: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus();
    };
  }, [onClose]);

  const name = LABEL[format];
  return (
    <div className="ic-backdrop" onClick={onClose}>
      <div
        ref={ref}
        className="ic-sheet fs-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fs-title"
        aria-describedby="fs-desc"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <span className={`ic-style-badge ic-style-${format} fs-sheet-badge`} aria-hidden="true">
          {name}
        </span>
        <h2 id="fs-title" className="ic-title">
          Make a {name} video too?
        </h2>
        <p id="fs-desc" className="ic-desc">
          We&apos;ll make a {name} version of your intro from the same story. It takes about a minute
          {from ? `, and your ${LABEL[from]} video stays saved` : ""}. You can switch between them anytime.
        </p>
        {error ? (
          <p className="fs-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="fs-actions">
          <button type="button" className="btn-secondary" disabled={busy} onClick={onClose}>
            Not now
          </button>
          <button type="button" className="btn-primary" disabled={busy} onClick={onYes}>
            {busy ? "Starting…" : `Yes, make ${name}`}
          </button>
        </div>
      </div>
    </div>
  );
}
