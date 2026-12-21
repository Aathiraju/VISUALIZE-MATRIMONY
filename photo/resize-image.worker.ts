/// <reference lib="webworker" />

// Web Worker for image resize. Runs in a separate thread so canvas/encode
// work never blocks the page's main thread — on Android Chrome this was the
// difference between the page freezing on 5+ photos and the grid populating
// progressively.
//
// Each message is a single photo request: { id, file }. The response is
// { id, ok: true, upload, thumbnail } or { id, ok: false, error }. Caller
// dispatches by id.
//
// Pipeline per photo:
//   1. file.arrayBuffer() → forces Android Photo Picker's lazy-loaded blob
//      bytes to materialize. Without this, the first createImageBitmap on
//      a lazy file can block on synchronous I/O inside the codec.
//   2. createImageBitmap(blob) — meta-only — read dims, close.
//   3. createImageBitmap(blob, { resizeWidth, resizeHeight, ... }) —
//      downscale happens inside the decode pipeline.
//   4. OffscreenCanvas + drawImage + convertToBlob for upload + thumbnail.

const UPLOAD_MAX_DIM = 1280;
const UPLOAD_QUALITY = 0.82;
const THUMB_MAX_DIM = 1080; // the preview fills ~320 css px on 3x screens
const THUMB_QUALITY = 0.9;

export type ResizeRequest = { id: string; file: File };
export type ResizeResponse =
  | { id: string; ok: true; upload: Blob; thumbnail: Blob }
  | { id: string; ok: false; error: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.addEventListener("message", async (ev: MessageEvent<ResizeRequest>) => {
  const { id, file } = ev.data;
  try {
    const result = await resize(file);
    const response: ResizeResponse = { id, ok: true, ...result };
    scope.postMessage(response);
  } catch (err) {
    const response: ResizeResponse = { id, ok: false, error: String(err) };
    scope.postMessage(response);
  }
});

async function resize(file: File): Promise<{ upload: Blob; thumbnail: Blob }> {
  // Force lazy Android Photo Picker bytes to materialize before handing
  // to the codec. arrayBuffer() awaits the underlying I/O cleanly; the
  // resulting Blob has its content in memory.
  const buffer = await file.arrayBuffer();
  const blob = new Blob([buffer], { type: file.type });

  // First decode: read dimensions only, then close to release the raster.
  // Needed because the resize-options form below requires both target dims.
  const meta = await createImageBitmap(blob);
  const sourceW = meta.width;
  const sourceH = meta.height;
  meta.close();
  if (sourceW === 0 || sourceH === 0) throw new Error("zero_dim");

  const { width: uW, height: uH } = scaleToFit(sourceW, sourceH, UPLOAD_MAX_DIM);

  // Second decode: downscale inside the decode pipeline. Full source
  // raster never materializes in worker memory.
  const bitmap = await createImageBitmap(blob, {
    resizeWidth: uW,
    resizeHeight: uH,
    resizeQuality: "high",
    imageOrientation: "from-image",
  });
  try {
    const upload = await encode(bitmap, uW, uH, UPLOAD_QUALITY);
    const { width: tW, height: tH } = scaleToFit(uW, uH, THUMB_MAX_DIM);
    const thumbnail = await encode(bitmap, tW, tH, THUMB_QUALITY);
    return { upload, thumbnail };
  } finally {
    bitmap.close();
  }
}

async function encode(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  quality: number,
): Promise<Blob> {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_canvas_context");
  // "high" enables Lanczos-grade resampling — visible quality difference
  // on the 6× thumbnail downscale for negligible CPU.
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  return canvas.convertToBlob({ type: "image/jpeg", quality });
}

function scaleToFit(w: number, h: number, max: number): { width: number; height: number } {
  if (w <= max && h <= max) return { width: w, height: h };
  const ratio = w > h ? max / w : max / h;
  return { width: Math.round(w * ratio), height: Math.round(h * ratio) };
}
