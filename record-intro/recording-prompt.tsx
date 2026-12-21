"use client";

import type { CSSProperties } from "react";

import { type IntroLanguage, type IntroPrompt, PROMPT_UI } from "@/lib/intro-prompts";

import s from "./record-intro.module.css";

type Props = {
  prompt: IntroPrompt;
  index: number;
  count: number;
  lang: IntroLanguage;
  promptMs: number;
  offsetMs: number;
  /** Changes when the clock restarts (resume), so the timer bar re-syncs. */
  syncKey: number | null;
  paused: boolean;
};

// One speaking cue at a time: topic, question, a short example in the user's
// own details, and a thin bar showing when the next cue arrives. Announced
// politely to screen readers; never a sound or notification.
export function RecordingPrompt({ prompt, index, count, lang, promptMs, offsetMs, syncKey, paused }: Props) {
  const ta = lang === "ta" ? s.ta : "";
  const ui = PROMPT_UI[lang];
  return (
    <section
      className={`${s.promptCard} ${paused ? s.isPaused : ""}`}
      aria-live="polite"
      aria-atomic="true"
      lang={lang === "ta" ? "ta" : "en"}
    >
      <div key={index} className={s.promptBody}>
        <div className={s.promptHead}>
          <span className={`${s.promptTopic} ${ta}`}>{prompt.topic}</span>
          {prompt.closing ? null : (
            <span className={s.promptCount} aria-hidden="true">
              {index + 1} / {count - 1}
            </span>
          )}
        </div>
        <p className={`${s.promptQuestion} ${ta}`}>{prompt.question}</p>
        {prompt.example ? (
          <p className={`${s.promptExample} ${ta}`}>
            <span className={s.promptExampleLabel}>{ui.tryLabel}</span>“{prompt.example}”
          </p>
        ) : (
          <p className={`${s.promptExample} ${s.promptHint} ${ta}`}>{prompt.hint}</p>
        )}
      </div>
      {prompt.closing ? null : (
        <div className={s.promptTimer} aria-hidden="true">
          <div
            key={`${index}-${syncKey}`}
            className={s.promptTimerFill}
            style={{ "--d": `${promptMs}ms`, "--delay": `-${Math.round(offsetMs)}ms` } as CSSProperties}
          />
        </div>
      )}
    </section>
  );
}
