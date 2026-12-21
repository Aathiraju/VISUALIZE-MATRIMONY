"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Camera + microphone + MediaRecorder lifecycle for the guided selfie intro.
//
// - One getUserMedia stream lives for the whole camera screen: prompts, the
//   countdown and pause/resume never restart it.
// - Only camera frames and microphone audio are recorded. Prompts, timers and
//   controls are DOM overlays and never touch the recorded stream.
// - Portrait output: phones already deliver portrait frames, which are
//   recorded as-is. A landscape camera (laptops) is centre-cropped to 9:16 on a
//   canvas, never stretched.
// - The saved video is not mirrored (it shows the user as others see them);
//   only the live preview is mirrored, which the component does with CSS.

export type CameraErrorKind =
  | "denied" // permission refused (camera and/or microphone)
  | "not-found" // no camera or microphone
  | "in-use" // device busy (another app / tab)
  | "insecure" // page not on HTTPS or localhost
  | "unsupported" // no getUserMedia / MediaRecorder
  | "interrupted" // camera or mic stopped while the screen was open
  | "recording-failed"
  | "unknown";

export type RecorderStatus = "idle" | "requesting" | "ready" | "recording" | "paused" | "error";

export type RecordedTake = {
  blob: Blob;
  mimeType: string;
  durationMs: number;
  /** Recording ended early because the camera/mic stopped. */
  interrupted: boolean;
};

type Options = {
  /** Called once per finished (not discarded) recording. */
  onFinished: (take: RecordedTake) => void;
  /** Upper bound for the recording; the timer normally stops it first. */
  maxDurationMs: number;
};

// Ordered by how widely the result plays back: MP4/H.264 first (Safari, newer
// Chrome), then WebM (Chrome, Firefox, Android).
const MIME_CANDIDATES = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4;codecs=avc1,mp4a",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return undefined;
  return MIME_CANDIDATES.find((t) => {
    try {
      return MediaRecorder.isTypeSupported(t);
    } catch {
      return false;
    }
  });
}

/** Why the camera cannot be used before even asking, or null if it can. */
export function cameraSupportProblem(): CameraErrorKind | null {
  if (typeof window === "undefined") return null;
  if (!window.isSecureContext) return "insecure";
  if (!navigator.mediaDevices?.getUserMedia) return "unsupported";
  if (typeof MediaRecorder === "undefined") return "unsupported";
  return null;
}

function classify(err: unknown): CameraErrorKind {
  const name = err instanceof DOMException || err instanceof Error ? err.name : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return "not-found";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "in-use";
    default:
      return "unknown";
  }
}

/** Centre-crops a landscape preview to a 9:16 portrait video track. */
function createPortraitCrop(video: HTMLVideoElement, audio: MediaStreamTrack[]) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const outH = Math.min(vh, 1280);
  const outW = Math.round((outH * 9) / 16 / 2) * 2; // even width for encoders
  const srcW = (vh * 9) / 16;
  const srcX = (vw - srcW) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d", { alpha: false });
  const draw = () => ctx?.drawImage(video, srcX, 0, srcW, vh, 0, 0, outW, outH);
  draw();

  let stopped = false;
  let handle = 0;
  const rvfc = "requestVideoFrameCallback" in video;
  const loop = () => {
    if (stopped) return;
    draw();
    // Frame-accurate when supported; a timer otherwise (keeps running in background tabs).
    handle = rvfc ? video.requestVideoFrameCallback(loop) : window.setTimeout(loop, 1000 / 30);
  };
  loop();

  const canvasStream = canvas.captureStream(30);
  const stream = new MediaStream([...canvasStream.getVideoTracks(), ...audio]);
  return {
    stream,
    stop() {
      stopped = true;
      if (rvfc) video.cancelVideoFrameCallback(handle);
      else window.clearTimeout(handle);
      canvasStream.getTracks().forEach((t) => t.stop());
    },
  };
}

export function useVideoRecorder({ onFinished, maxDurationMs }: Options) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [error, setError] = useState<CameraErrorKind | null>(null);
  /** performance.now() at which recording started, shifted forward by any paused time. */
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [micLive, setMicLive] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const previewRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cropRef = useRef<{ stop(): void } | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const pausedAtRef = useRef<number | null>(null);
  const discardRef = useRef(false);
  const interruptedRef = useRef(false);
  const requestingRef = useRef(false);
  const unmountedRef = useRef(false);
  const statusRef = useRef<RecorderStatus>("idle");
  const onFinishedRef = useRef(onFinished);

  useEffect(() => {
    onFinishedRef.current = onFinished;
  }, [onFinished]);

  const setStatusBoth = useCallback((s: RecorderStatus) => {
    statusRef.current = s;
    setStatus(s);
  }, []);

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => {
      t.onended = null;
      t.onmute = null;
      t.onunmute = null;
      t.stop();
    });
    streamRef.current = null;
    if (previewRef.current) previewRef.current.srcObject = null;
    setMicLive(false);
  }, []);

  /** Stops the recorder; onstop decides whether the take is kept or dropped. */
  const stopRecorder = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec || rec.state === "inactive") return;
    try {
      rec.stop();
    } catch {
      /* already stopping */
    }
  }, []);

  const fail = useCallback(
    (kind: CameraErrorKind) => {
      discardRef.current = true;
      stopRecorder();
      releaseStream();
      setError(kind);
      setStatusBoth("error");
    },
    [releaseStream, setStatusBoth, stopRecorder],
  );

  /** Camera or mic went away (permission revoked, device unplugged, OS took it). */
  const onTrackEnded = useCallback(() => {
    if (statusRef.current === "recording" || statusRef.current === "paused") {
      // Keep what was recorded; the preview explains what happened.
      interruptedRef.current = true;
      stopRecorder();
      releaseStream();
      return;
    }
    fail("interrupted");
  }, [fail, releaseStream, stopRecorder]);

  /** Callback ref for the live preview <video>. */
  const attachPreview = useCallback((el: HTMLVideoElement | null) => {
    previewRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      el.play().catch(() => {});
    }
  }, []);

  const openCamera = useCallback(async () => {
    if (requestingRef.current || streamRef.current) return; // one stream at a time
    const problem = cameraSupportProblem();
    if (problem) {
      setError(problem);
      setStatusBoth("error");
      return;
    }
    requestingRef.current = true;
    setError(null);
    setStatusBoth("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (unmountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      if (!stream.getVideoTracks().length || !stream.getAudioTracks().length) {
        stream.getTracks().forEach((t) => t.stop());
        fail("not-found");
        return;
      }
      streamRef.current = stream;
      stream.getTracks().forEach((t) => (t.onended = onTrackEnded));
      const mic = stream.getAudioTracks()[0];
      setMicLive(!mic.muted && mic.readyState === "live");
      mic.onmute = () => setMicLive(false);
      mic.onunmute = () => setMicLive(true);

      const video = previewRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => {});
        // Dimensions are needed to choose the portrait strategy at record time.
        if (!video.videoWidth) {
          await new Promise<void>((resolve) => {
            const done = () => resolve();
            video.addEventListener("loadedmetadata", done, { once: true });
            window.setTimeout(done, 1500);
          });
        }
      }
      if (!unmountedRef.current) setStatusBoth("ready");
    } catch (err) {
      if (!unmountedRef.current) fail(classify(err));
    } finally {
      requestingRef.current = false;
    }
  }, [fail, onTrackEnded, setStatusBoth]);

  const startRecording = useCallback((): boolean => {
    const stream = streamRef.current;
    if (!stream || recorderRef.current || statusRef.current !== "ready") return false;

    const video = previewRef.current;
    const landscape = video && video.videoWidth > video.videoHeight;
    let recordStream = stream;
    cropRef.current = null;
    if (landscape && typeof HTMLCanvasElement.prototype.captureStream === "function") {
      const crop = createPortraitCrop(video, stream.getAudioTracks());
      cropRef.current = crop;
      recordStream = crop.stream;
    }

    const mimeType = pickMimeType();
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(recordStream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 2_500_000,
        audioBitsPerSecond: 128_000,
      });
    } catch {
      cropRef.current?.stop();
      cropRef.current = null;
      fail("recording-failed");
      return false;
    }

    chunksRef.current = [];
    discardRef.current = false;
    interruptedRef.current = false;
    pausedAtRef.current = null;
    recorderRef.current = rec;

    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    rec.onstart = () => {
      const t = performance.now();
      startedAtRef.current = t;
      setStartedAt(t);
      setStatusBoth("recording");
    };
    rec.onerror = () => {
      interruptedRef.current = true;
      stopRecorder();
    };
    rec.onstop = () => {
      cropRef.current?.stop();
      cropRef.current = null;
      recorderRef.current = null;
      const began = startedAtRef.current;
      const end = pausedAtRef.current ?? performance.now();
      const durationMs = began == null ? 0 : Math.min(maxDurationMs, Math.max(0, end - began));
      startedAtRef.current = null;
      pausedAtRef.current = null;
      setStartedAt(null);
      const chunks = chunksRef.current;
      chunksRef.current = [];
      if (unmountedRef.current) return;

      if (discardRef.current) {
        discardRef.current = false;
        if (statusRef.current !== "error") setStatusBoth(streamRef.current ? "ready" : "idle");
        return;
      }
      const type = rec.mimeType || mimeType || "video/webm";
      const blob = new Blob(chunks, { type });
      if (!blob.size) {
        fail(interruptedRef.current ? "interrupted" : "recording-failed");
        return;
      }
      setStatusBoth(streamRef.current ? "ready" : "idle");
      onFinishedRef.current({ blob, mimeType: type, durationMs, interrupted: interruptedRef.current });
    };

    try {
      // 1 s slices: a sudden interruption still leaves usable data.
      rec.start(1000);
    } catch {
      recorderRef.current = null;
      cropRef.current?.stop();
      cropRef.current = null;
      fail("recording-failed");
      return false;
    }
    return true;
  }, [fail, maxDurationMs, setStatusBoth, stopRecorder]);

  /** Finish and keep the take. */
  const finishRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === "paused") {
      try {
        rec.resume();
      } catch {
        /* stop() below still works */
      }
    }
    stopRecorder();
  }, [stopRecorder]);

  /** Stop and throw the take away (exit → "Discard recording"). */
  const discardRecording = useCallback(() => {
    discardRef.current = true;
    stopRecorder();
  }, [stopRecorder]);

  /** Freezes recording and the prompt clock (exit confirmation is open). */
  const pauseRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec || rec.state !== "recording") return false;
    try {
      rec.pause();
    } catch {
      return false; // Older browsers: keep recording while the dialog is open.
    }
    pausedAtRef.current = performance.now();
    setStatusBoth("paused");
    return true;
  }, [setStatusBoth]);

  const resumeRecording = useCallback(() => {
    const rec = recorderRef.current;
    const pausedAt = pausedAtRef.current;
    if (!rec || rec.state !== "paused" || pausedAt == null) return;
    // Shift the start forward by the pause so timer, prompts and video stay in step.
    const shifted = (startedAtRef.current ?? pausedAt) + (performance.now() - pausedAt);
    startedAtRef.current = shifted;
    pausedAtRef.current = null;
    try {
      rec.resume();
    } catch {
      /* ignore */
    }
    setStartedAt(shifted);
    setStatusBoth("recording");
  }, [setStatusBoth]);

  const closeCamera = useCallback(() => {
    discardRef.current = true;
    stopRecorder();
    releaseStream();
    setStatusBoth("idle");
  }, [releaseStream, setStatusBoth, stopRecorder]);

  // Leaving the page or the camera screen: release the camera and mic.
  useEffect(() => {
    unmountedRef.current = false;
    const onPageHide = () => {
      discardRef.current = true;
      stopRecorder();
      releaseStream();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      unmountedRef.current = true;
      window.removeEventListener("pagehide", onPageHide);
      discardRef.current = true;
      stopRecorder();
      cropRef.current?.stop();
      releaseStream();
    };
  }, [releaseStream, stopRecorder]);

  return {
    status,
    error,
    startedAt,
    micLive,
    streamRef,
    attachPreview,
    openCamera,
    startRecording,
    finishRecording,
    discardRecording,
    pauseRecording,
    resumeRecording,
    closeCamera,
  };
}
