"use client";

import { useEffect, useState } from "react";

import { isRecordedIntro, loadRecordedIntro } from "@/lib/recorded-intro";

import { VideoProgress } from "./video-progress";

// Top of /done: the user's own recorded intro (when they chose "record"),
// otherwise the backend story video's progress as before.
export function DoneIntroVideo() {
  const [mode, setMode] = useState<"unknown" | "recorded" | "animated">("unknown");
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isRecordedIntro()) {
      setMode("animated");
      return;
    }
    setMode("recorded");
    let made: string | null = null;
    let live = true;
    loadRecordedIntro()
      .then((blob) => {
        if (!live || !blob) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      })
      .catch((e) => console.warn("[jodii] recorded intro not found", e));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, []);

  if (mode === "animated") return <VideoProgress />;
  if (mode === "unknown" || !url) return null;
  return (
    <div className="done-intro">
      <video className="done-intro-video" src={url} controls playsInline preload="metadata" />
      <span className="done-intro-tag">Your intro video</span>
    </div>
  );
}
