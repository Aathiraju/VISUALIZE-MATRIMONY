"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { type StoryStyle, getStoryStyle, setStoryStyle } from "@/lib/story-style";

import { DeviceAccessPrompt, devicesReady } from "./device-access-prompt";

// Session flags. VERIFIED is set only after the OTP step passes validation and
// is checked by /record-intro, so the recording page cannot be opened directly.
export const OTP_VERIFIED_KEY = "jodii:otp-verified";
export const INTRO_STYLE_KEY = "jodii:intro-style";
// Set by /record-intro's Back button: reopen this sheet on the OTP step.
export const INTRO_REOPEN_KEY = "jodii:intro-choice-reopen";

type Style = "record" | "animated";

const OPTIONS: { id: Style; title: string; text: string; img: string; alt: string }[] = [
  {
    id: "record",
    title: "Record your own video",
    text: "Introduce yourself in your own voice. We'll guide you on what to say.",
    img: "/intro-choice/record.png",
    alt: "A smiling young man recording a selfie video",
  },
  {
    id: "animated",
    title: "Create an animated video",
    text: "Share a few details about yourself, and we'll create a video for you.",
    img: "/intro-choice/animated.png",
    alt: "An animated character",
  },
];

// After "Create an animated video": which kind of animation plays in the
// previews and the final video.
const STYLES: { id: StoryStyle; badge: string; title: string; text: string }[] = [
  { id: "2d", badge: "2D", title: "Cartoon style", text: "Fun drawn characters" },
  { id: "3d", badge: "3D", title: "Realistic style", text: "Realistic-looking characters" },
];

/** Warm the browser cache so the sheet's pictures are there the moment it opens. */
export function preloadIntroChoiceImages() {
  for (const o of OPTIONS) {
    const img = new window.Image();
    img.decoding = "async";
    img.src = o.img;
  }
}

// Bottom sheet shown right after OTP verification on register/1.
export function IntroChoiceSheet({
  onAnimated,
  onRecord,
  onClose,
}: {
  onAnimated: () => void;
  /** Called just before leaving for /record-intro (saves the answers so far). */
  onRecord?: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [choice, setChoice] = useState<Style | null>(null);
  const [anim, setAnim] = useState<StoryStyle | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [askAccess, setAskAccess] = useState(false);

  // Focus moves into the sheet; Escape closes it (stays on the OTP screen).
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector(".da-card") && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus();
    };
  }, [onClose]);

  // coming back to the sheet keeps an earlier 2D / 3D pick
  useEffect(() => {
    if (sessionStorage.getItem(INTRO_STYLE_KEY) === "animated") setAnim(getStoryStyle());
  }, []);

  const canGo = choice === "record" || (choice === "animated" && anim !== null);

  // Continue: ask for camera + location first (skipped when both are allowed).
  async function onContinue() {
    if (!canGo) return;
    if (await devicesReady()) proceed();
    else setAskAccess(true);
  }

  function proceed() {
    if (!canGo) return;
    sessionStorage.setItem(INTRO_STYLE_KEY, choice!);
    if (choice === "record") {
      onRecord?.();
      router.push("/record-intro");
    } else {
      setStoryStyle(anim ?? "2d");
      onAnimated();
    }
  }

  return (
    <div className="ic-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="ic-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ic-title"
        aria-describedby="ic-desc"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="ic-title" className="ic-title">
          How would you introduce yourself?
        </h2>
        <p id="ic-desc" className="ic-desc">
          Choose a video style that you&apos;re comfortable with.
        </p>
        <div className="ic-options" role="radiogroup" aria-labelledby="ic-title">
          {OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={choice === o.id}
              className={`ic-card${choice === o.id ? " ic-card-on" : ""}${o.id === "animated" ? " ic-card-anim" : ""}`}
              onClick={() => setChoice(o.id)}
            >
              <span className="ic-thumb">
                <Image src={o.img} alt={o.alt} width={360} height={410} sizes="80px" unoptimized priority style={{ objectFit: "contain" }} />
              </span>
              <span className="ic-body">
                <span className="ic-card-title">{o.title}</span>
                <span className="ic-card-text">{o.text}</span>
              </span>
              <span className="ic-radio" aria-hidden="true" />
            </button>
          ))}
        </div>
        {choice === "animated" && (
          <div className="ic-sub">
            <p className="ic-sub-title">Choose animation style</p>
            <div className="ic-sub-row" role="radiogroup" aria-label="Animation style">
              {STYLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={anim === s.id}
                  className={`ic-style${anim === s.id ? " ic-style-on" : ""}`}
                  onClick={() => setAnim(s.id)}
                >
                  <span className={`ic-style-badge ic-style-${s.id}`}>{s.badge}</span>
                  <span className="ic-style-title">{s.title}</span>
                  <span className="ic-style-text">{s.text}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <button type="button" className="btn-primary ic-cta" disabled={!canGo} onClick={onContinue}>
          Continue
        </button>
      </div>
      {askAccess && (
        <div onClick={(e) => e.stopPropagation()}>
          <DeviceAccessPrompt
            onDone={() => {
              setAskAccess(false);
              proceed();
            }}
          />
        </div>
      )}
    </div>
  );
}
