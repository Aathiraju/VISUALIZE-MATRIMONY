"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { buildStoryProfile } from "@/lib/story-profile";
import { storyUrl } from "@/lib/story-style";
import { isOnboarded } from "@/lib/submit-onboarding";

// Plays the story (2D app/animation.html or 3D app/animation-3d.html, as chosen) in its video-only mode, built from the answers
// saved on register/1 (incl. skin tone and avatar) and register/2. The buttons under the video talk to it
// with postMessage; the video reports back whether it is playing or ended.
// "Save video" asks the player to replay and record itself; the finished file
// comes back as a Blob and is downloaded.
export function StoryPlayer({ nextHref }: { nextHref: string }) {
  const router = useRouter();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(true);
  const [ended, setEnded] = useState(false);
  // null = not saving; 0..1 = recording progress
  const [saving, setSaving] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ url: string; file: string } | null>(null);
  // voice-over clips are generated before the video starts
  const [voiceLoading, setVoiceLoading] = useState(false);

  useEffect(() => {
    const read = (k: string) => JSON.parse(sessionStorage.getItem(k) ?? "{}");
    const profile = buildStoryProfile(read("jodii:p1"), read("jodii:p2"), read("jodii:p3"));
    setSrc(`${storyUrl("embed=1")}#p=${encodeURIComponent(JSON.stringify(profile))}`);

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow) return;
      if (e.data?.type === "jodii-story-state") {
        setPlaying(Boolean(e.data.playing));
        setEnded(Boolean(e.data.ended));
      }
      if (e.data?.type === "jodii-story-voice") setVoiceLoading(e.data.state === "loading");
      if (e.data?.type === "jodii-story-rec") {
        if (e.data.error) {
          setSaving(null);
          setSaveError(String(e.data.error));
        } else if (e.data.done && e.data.blob instanceof Blob) {
          setSaving(null);
          const slug = String(e.data.name || "my").trim().replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase() || "my";
          const file = `${slug}-jodii-frames.${e.data.ext === "mp4" ? "mp4" : "webm"}`;
          const url = URL.createObjectURL(e.data.blob);
          setSaved((old) => {
            if (old) URL.revokeObjectURL(old.url);
            return { url, file };
          });
          download(url, file);
        } else if (typeof e.data.progress === "number") {
          setSaving(e.data.progress);
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const send = (cmd: "toggle" | "replay" | "record") => {
    // The player is served from this same site, so Play / Pause / Replay press
    // its own controls directly and read the result back. This does not depend
    // on postMessage being delivered (some browsers / wrappers drop it).
    // Recording and anything that fails here still go through postMessage.
    if (cmd !== "record") {
      try {
        const doc = frameRef.current?.contentDocument;
        const btn = doc?.querySelector<HTMLButtonElement>(cmd === "toggle" ? "#play" : "#restart");
        const play = doc?.querySelector<HTMLButtonElement>("#play");
        if (btn && play) {
          btn.click();
          const label = play.textContent?.trim();
          setPlaying(label === "Pause");
          setEnded(label === "Replay");
          return;
        }
      } catch {
        // not reachable (e.g. still loading): fall back to postMessage
      }
    }
    frameRef.current?.contentWindow?.postMessage({ type: "jodii-story-cmd", cmd }, window.location.origin);
  };

  const startSave = () => {
    setSaveError(null);
    setSaving(0);
    send("record");
  };

  const playLabel = ended ? "↻ Play again" : playing ? "❚❚ Pause" : "▶ Play";

  return (
    <>
      <div
        style={{
          margin: "16px auto 12px",
          // portrait 9:16, as tall as the screen allows above the controls and button bar
          width: "min(100%, calc((100dvh - 270px) * 9 / 16))",
          aspectRatio: "9 / 16",
          borderRadius: 16,
          overflow: "hidden",
          background: "#2a0a1c",
        }}
      >
        {src && (
          <iframe
            ref={frameRef}
            title="Your profile story"
            src={src}
            allow="autoplay"
            style={{ width: "100%", height: "100%", border: 0, display: "block" }}
          />
        )}
      </div>

      {voiceLoading && (
        <p role="status" style={{ margin: "0 0 12px", fontSize: 14, textAlign: "center" }}>
          🎙️ Adding voice-over…
        </p>
      )}
      <div style={{ display: "flex", gap: 12, justifyContent: "center", marginBottom: 16 }}>
        <button
          type="button"
          className="btn-secondary"
          style={{ flex: 1, maxWidth: 180, padding: "0 16px" }}
          disabled={saving !== null || voiceLoading}
          onClick={() => send("toggle")}
          aria-label={ended ? "Play again" : playing ? "Pause video" : "Play video"}
        >
          {playLabel}
        </button>
        <button
          type="button"
          className="btn-secondary"
          style={{ flex: 1, maxWidth: 180, padding: "0 16px" }}
          disabled={saving !== null || voiceLoading}
          onClick={() => send("replay")}
          aria-label="Replay from the start"
        >
          ↺ Replay
        </button>
      </div>

      <div style={{ textAlign: "center", marginBottom: 16 }}>
        {saving !== null ? (
          <p role="status" style={{ margin: 0, fontSize: 14 }}>
            Saving your video… {Math.round(saving * 100)}%
            <br />
            <span style={{ opacity: 0.7 }}>Keep this screen open while it plays through.</span>
          </p>
        ) : (
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: "0 20px", maxWidth: 372, width: "100%" }}
            disabled={voiceLoading}
            onClick={() => (saved ? download(saved.url, saved.file) : startSave())}
          >
            ⬇ {saved ? "Download again" : "Save video"}
          </button>
        )}
        {saveError && (
          <p role="alert" className="ht-error" style={{ marginTop: 8 }}>
            {saveError}
          </p>
        )}
      </div>

      <div className="cta-bar">
        <button
          type="button"
          className="btn-primary"
          // already saved by Jodi AI's "Review & save": register/3 (the same answers) is skipped
          onClick={() => router.push(isOnboarded() ? "/done" : nextHref)}
        >
          {ended || saved ? "Continue" : "Skip"}
        </button>
      </div>
    </>
  );
}

function download(url: string, file: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
