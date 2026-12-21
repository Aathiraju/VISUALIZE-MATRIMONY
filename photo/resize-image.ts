// Prepare an image File for upload + preview:
//
//   upload    — 1280-px max JPEG, what we POST to the server
//   thumbnail — 1080-px max JPEG, the big profile-picture preview
//
// Heavy lifting (createImageBitmap + OffscreenCanvas + JPEG encode) lives in
// `resize-image.worker.ts` so it runs OFF the main thread. The main thread
// stays responsive — on Android Chrome that's the difference between the
// page freezing on 5+ photos and the grid populating progressively.
//
// This module is the manager: one singleton worker, requests keyed by id,
// per-request timeout. If the worker crashes or times out, it terminates
// and respawns on the next request. If the browser lacks Worker or
// OffscreenCanvas (very old iOS / Android Chrome), we fall back to a
// main-thread <img>+canvas path so those users get at least the same
// behavior they have today.

import type { ResizeRequest, ResizeResponse } from "./resize-image.worker";

const UPLOAD_MAX_DIM = 1280;
const UPLOAD_QUALITY = 0.82;
const THUMB_MAX_DIM = 1080; // the preview fills ~320 css px on 3x screens
const THUMB_QUALITY = 0.9;
const TIMEOUT_MS = 8_000;

export type PreparedImage = {
  upload: File;
  thumbnail: File;
};

type Pending = {
  resolve: (value: PreparedImage) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

let worker: Worker | null = null;
// Sticks once we've decided the worker path is unusable (e.g. iOS Safari
// < 15.4 doesn't support `type: "module"` workers and `new Worker(...)`
// throws synchronously). After this flips, every call routes to the
// main-thread fallback for the rest of the session.
let workerUnusable = false;
const pending = new Map<string, Pending>();

function workerSupported(): boolean {
  return (
    !workerUnusable &&
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined" &&
    typeof createImageBitmap === "function"
  );
}

function getWorker(): Worker | null {
  if (worker) return worker;
  let w: Worker;
  try {
    w = new Worker(new URL("./resize-image.worker.ts", import.meta.url), {
      type: "module",
    });
  } catch {
    // Module worker spawn failed — older Safari, sandboxed iframe, CSP
    // mismatch, or bundler weirdness. Don't try again this session.
    workerUnusable = true;
    return null;
  }
  w.addEventListener("message", (ev: MessageEvent<ResizeResponse>) => {
    const { id } = ev.data;
    const entry = pending.get(id);
    if (!entry) return;
    pending.delete(id);
    clearTimeout(entry.timer);
    if (ev.data.ok) {
      entry.resolve({
        upload: blobToFile(ev.data.upload),
        thumbnail: blobToFile(ev.data.thumbnail),
      });
    } else {
      entry.reject(new Error(ev.data.error));
    }
  });
  w.addEventListener("error", () => {
    // Worker crashed — reject everything in flight and force respawn.
    rejectAllPending(new Error("worker_error"));
    terminateWorker();
  });
  worker = w;
  return w;
}

function terminateWorker(): void {
  if (worker) {
    worker.terminate();
    worker = null;
  }
}

function rejectAllPending(err: Error): void {
  for (const [id, entry] of pending) {
    clearTimeout(entry.timer);
    entry.reject(err);
    pending.delete(id);
  }
}

function blobToFile(blob: Blob): File {
  return new File([blob], "photo.jpg", { type: "image/jpeg", lastModified: Date.now() });
}

let nextId = 0;
function genId(): string {
  nextId = (nextId + 1) % Number.MAX_SAFE_INTEGER;
  return `r${nextId}`;
}

export async function resizeImageToJpeg(file: File): Promise<PreparedImage> {
  if (!workerSupported()) {
    return doResizeMainThread(file);
  }
  const w = getWorker();
  if (!w) {
    // getWorker() just flipped workerUnusable. Route to the main-thread
    // fallback so the call still resolves.
    return doResizeMainThread(file);
  }
  const id = genId();
  return new Promise<PreparedImage>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      // Worker may be stuck on the codec — terminate so the next request
      // starts clean. Other in-flight requests get rejected too.
      rejectAllPending(new Error("resize_timeout"));
      terminateWorker();
      reject(new Error("resize_timeout"));
    }, TIMEOUT_MS);
    pending.set(id, { resolve, reject, timer });
    const req: ResizeRequest = { id, file };
    w.postMessage(req);
  });
}

// ─────────────────────────────────────────────────────────────────────────
// Main-thread fallback for browsers without Worker / OffscreenCanvas.
// Mirrors the worker pipeline using <img> + HTMLCanvasElement. Slower and
// blocks the main thread, but at least functional.
// ─────────────────────────────────────────────────────────────────────────

async function doResizeMainThread(file: File): Promise<PreparedImage> {
  return withTimeout(resizeViaImage(file), TIMEOUT_MS, "resize_timeout");
}

async function resizeViaImage(file: File): Promise<PreparedImage> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    if (img.naturalWidth === 0 || img.naturalHeight === 0) throw new Error("zero_dim");
    const { width: uW, height: uH } = scaleToFit(img.naturalWidth, img.naturalHeight, UPLOAD_MAX_DIM);
    const upload = await drawAndEncode(img, uW, uH, UPLOAD_QUALITY);
    const { width: tW, height: tH } = scaleToFit(uW, uH, THUMB_MAX_DIM);
    const thumbnail = await drawAndEncode(img, tW, tH, THUMB_QUALITY);
    return { upload, thumbnail };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function drawAndEncode(
  source: HTMLImageElement,
  width: number,
  height: number,
  quality: number,
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_canvas_context");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
  const blob = await canvasToBlob(canvas, "image/jpeg", quality);
  return blobToFile(blob);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image_load_failed"));
    img.src = src;
  });
}

function scaleToFit(w: number, h: number, max: number): { width: number; height: number } {
  if (w <= max && h <= max) return { width: w, height: h };
  const ratio = w > h ? max / w : max / h;
  return { width: Math.round(w * ratio), height: Math.round(h * ratio) };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("canvas_to_blob_failed"));
      },
      type,
      quality,
    );
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
}
