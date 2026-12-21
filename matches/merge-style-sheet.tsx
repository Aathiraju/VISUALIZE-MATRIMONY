"use client";

import { useEffect, useRef, useState } from "react";

import { AVATARS } from "@/lib/avatars";
import { type StoryStyle, getStoryStyle } from "@/lib/story-style";
import { loginGender } from "@/lib/together";

import { Avatar3D } from "./avatar-3d";

// Bottom sheet opened by Merge on a Matches card: pick 2D (cartoon) or 3D
// (realistic) for the merged film. Each option shows an avatar drawn in that
// style, so the difference is seen rather than read. Same look as the
// "Choose animation style" step of the intro-style sheet (.ic-* classes).
// A style the match has no video in is greyed out (both videos must be the
// same style); one the user has no video in yet says it will be made first.
export function MergeStyleSheet({
  name,
  initial,
  unavailable = {},
  notes = {},
  loading = false,
  onMake,
  onClose,
}: {
  /** The match's name, for the heading. */
  name: string;
  /** Style to start on (e.g. the video on the card); otherwise the one picked at sign-up. */
  initial?: StoryStyle;
  /** Styles that can't be picked, with the reason shown under them. */
  unavailable?: Partial<Record<StoryStyle, string>>;
  /** A line under a style, e.g. "You'll make your 3D video first". */
  notes?: Partial<Record<StoryStyle, string>>;
  /** Still finding out which videos the user has. */
  loading?: boolean;
  onMake: (style: StoryStyle) => void;
  onClose: () => void;
}) {
  const [style, setStyle] = useState<StoryStyle | null>(null);
  const [gender, setGender] = useState<"m" | "f">("m");
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // start on the card's video style, else the one picked at sign-up; never on one that can't be picked
    const want = initial ?? getStoryStyle();
    const other: StoryStyle = want === "2d" ? "3d" : "2d";
    setStyle(!unavailable[want] ? want : !unavailable[other] ? other : null);
    setGender(loginGender() === "female" ? "f" : "m");
    const prev = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.querySelectorAll("video").forEach((v) => v.pause()); // card video underneath
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus();
    };
    // the start style is set once, when the sheet opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);

  const options: { id: StoryStyle; title: string; text: string }[] = [
    { id: "2d", title: "Cartoon style", text: "Fun drawn characters" },
    { id: "3d", title: "Realistic style", text: "Realistic-looking characters" },
  ];

  return (
    <div className="ic-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="ic-sheet merge-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="merge-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="merge-title" className="ic-title">
          Merge your video with {name}
        </h2>
        <p className="ic-desc">Choose how you two should look in the film.</p>
        <div className="ic-sub-row merge-style-row" role="radiogroup" aria-labelledby="merge-title">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={style === o.id}
              aria-disabled={!!unavailable[o.id]}
              disabled={!!unavailable[o.id]}
              className={`ic-style merge-style${style === o.id ? " ic-style-on" : ""}${unavailable[o.id] ? " is-off" : ""}`}
              onClick={() => setStyle(o.id)}
            >
              <span className={`merge-avatar merge-avatar-${o.id}`} aria-hidden="true">
                {o.id === "2d" ? (
                  <span className="merge-avatar-svg" dangerouslySetInnerHTML={{ __html: AVATARS[gender][0]?.svg ?? "" }} />
                ) : (
                  <Avatar3D gender={gender} />
                )}
                <span className="merge-avatar-tag">{o.id.toUpperCase()}</span>
              </span>
              <span className="ic-style-title">{o.title}</span>
              <span className="ic-style-text">{o.text}</span>
              {unavailable[o.id] || notes[o.id] ? (
                <span className={`merge-style-note${unavailable[o.id] ? " is-off" : ""}`}>{unavailable[o.id] ?? notes[o.id]}</span>
              ) : null}
            </button>
          ))}
        </div>
        {!loading && unavailable["2d"] && unavailable["3d"] ? (
          <p className="merge-style-none" role="alert">
            {name} has no video to merge with yet.
          </p>
        ) : null}
        <button type="button" className="btn-primary ic-cta" disabled={!style || loading} onClick={() => style && onMake(style)}>
          {loading ? "Checking your videos…" : "Make our video"}
        </button>
      </div>
    </div>
  );
}
