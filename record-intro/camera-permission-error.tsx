"use client";

import { useEffect, useState } from "react";

import { CameraOffIcon } from "./icons";
import s from "./record-intro.module.css";
import type { CameraErrorKind } from "./use-video-recorder";

type Props = {
  kind: CameraErrorKind;
  onRetry: () => void;
  onBack: () => void;
};

type Platform = "ios" | "android" | "desktop";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

const ALLOW_STEPS: Record<Platform, string[]> = {
  android: [
    "Tap the icon on the left of the address bar.",
    "Open Permissions, then allow Camera and Microphone.",
    "Come back here and tap Try again.",
  ],
  ios: [
    "Tap “aA” in the address bar, then Website Settings.",
    "Set Camera and Microphone to Allow.",
    "If you don’t see them, open Settings › Safari › Camera (and Microphone) and choose Allow.",
    "Come back here and tap Try again.",
  ],
  desktop: [
    "Click the camera or lock icon in the address bar.",
    "Allow Camera and Microphone for this site.",
    "Then click Try again.",
  ],
};

const COPY: Record<CameraErrorKind, { title: string; body: string }> = {
  denied: {
    title: "Allow camera and microphone",
    body: "To record your introduction we need your camera and microphone. Nothing is recorded until you tap the record button.",
  },
  "not-found": {
    title: "We couldn’t find a camera",
    body: "This device doesn’t seem to have a front camera and microphone we can use. Try on your phone instead.",
  },
  "in-use": {
    title: "Your camera is busy",
    body: "Another app or browser tab is using the camera. Close it (for example a video call), then try again.",
  },
  insecure: {
    title: "Camera needs a secure page",
    body: "Browsers only allow the camera on secure (https) pages. Open this page using its https link, then try again.",
  },
  unsupported: {
    title: "This browser can’t record video",
    body: "Please open this page in the latest Chrome (Android) or Safari (iPhone) to record your introduction.",
  },
  interrupted: {
    title: "The camera stopped",
    body: "The camera or microphone was turned off or taken by another app. Try again when you’re ready.",
  },
  "recording-failed": {
    title: "Recording didn’t start",
    body: "Something went wrong while starting the recording. Please try again.",
  },
  unknown: {
    title: "We couldn’t open your camera",
    body: "Please check that your camera and microphone are allowed for this site, then try again.",
  },
};

// Friendly, actionable error for camera/mic problems, with a retry. When the
// browser exposes permission state, a permission granted in settings retries
// automatically.
export function CameraPermissionError({ kind, onRetry, onBack }: Props) {
  const [platform, setPlatform] = useState<Platform>("desktop");
  useEffect(() => setPlatform(detectPlatform()), []);

  useEffect(() => {
    if (kind !== "denied" || !navigator.permissions?.query) return;
    let cancelled = false;
    const statuses: PermissionStatus[] = [];
    const check = () => {
      if (!cancelled && statuses.length === 2 && statuses.every((p) => p.state === "granted")) onRetry();
    };
    Promise.all(
      (["camera", "microphone"] as const).map((name) =>
        navigator.permissions.query({ name: name as PermissionName }).then((st) => {
          statuses.push(st);
          st.onchange = check;
        }),
      ),
    ).catch(() => {
      /* Firefox/Safari may not support these names */
    });
    return () => {
      cancelled = true;
      statuses.forEach((st) => (st.onchange = null));
    };
  }, [kind, onRetry]);

  const copy = COPY[kind];
  const canRetry = kind !== "unsupported" && kind !== "insecure";

  return (
    <div className={s.page} role="alert">
      <main className={`screen ${s.screenEnter}`} style={{ paddingBottom: 176 }}>
        <div className={s.statusIcon}>
          <CameraOffIcon />
        </div>
        <h1 className={s.title}>{copy.title}</h1>
        <p className={s.lead}>{copy.body}</p>
        {kind === "denied" ? (
          <ol className={s.steps}>
            {ALLOW_STEPS[platform].map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        ) : null}
      </main>
      <div className="cta-bar">
        <div className={s.ctaStack}>
          {canRetry ? (
            <button type="button" className="btn-primary" onClick={onRetry}>
              Try again
            </button>
          ) : null}
          <button type="button" className={canRetry ? s.textButton : "btn-primary"} onClick={onBack}>
            Go back
          </button>
        </div>
      </div>
    </div>
  );
}
