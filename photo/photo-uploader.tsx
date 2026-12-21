// app/photo/photo-uploader.tsx
"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { CameraSheet } from "./camera-sheet";
import { PHOTO_KEY } from "@/lib/onboarding-payload";

import { type PreparedImage, resizeImageToJpeg } from "./resize-image";

export type PhotoRejectionReason =
  | "face_not_detected"
  | "nsfw"
  | "duplicate"
  | "blur"
  | "limit_exceeded"
  | "other";

export type PhotoUploaderCopy = {
  addPhoto: string;
  retakePhoto: string;
  uploadPhoto: string;
  validating: string;
  preparing: string;
  uploadError: string;
  previewAlt: string;
  continuePhoto: string;
  profilePictureBadge: string;
  gridContinue: string;
  removePhotoLabel: string;
  addPhotosLarge: string;
  addPhotosSmall: string;
  createdSuccessfully: string;
  successBody: string;
  successCta: string;
  maxPhotosError: string;
  takeSelfie: string;
  fromGallery: string;
  frameHint: string;
  tips: string[];
  tipsTitle: string;
  skip: string;
  privacy: string;
  rejectionByReason: Record<PhotoRejectionReason, string>;
};

type Props = {
  forceSkip: boolean;
  copy: PhotoUploaderCopy;
  gender: "male" | "female";
  /** Where Continue goes once the photos are uploaded (default: Jodi AI). */
  next?: string;
};

type UploadStatus = "preparing" | "queued" | "uploading" | "done" | "failed";
type Phase = "idle" | "uploading" | "complete";

type Photo = {
  id: string;
  // 1280-px JPEG, what we POST. Null while uploadStatus === "preparing" or
  // while a "failed" tile is still waiting for its resize to finish.
  file: File | null;
  // Blob URL of the 200-px JPEG used as the preview `<img>` src. Null
  // means render the placeholder shell (gray square with a spinner or X)
  // instead of an <img>.
  thumbnailUrl: string | null;
  uploadStatus: UploadStatus;
};

const MAX_PHOTOS = 5; // the first one is the profile picture
const UPLOAD_TIMEOUT_MS = 10_000;
const OVERALL_TIMEOUT_MS = 20_000;

function Spinner({ size = 20, color = "#fff" }: { size?: number; color?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ animation: "photo-spinner-rotate 0.9s linear infinite" }}
    >
      <circle cx="12" cy="12" r="9" stroke={color} strokeOpacity="0.3" strokeWidth="3" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckBadge() {
  return (
    <div
      style={{
        position: "absolute",
        bottom: 2,
        right: 2,
        width: 18,
        height: 18,
        borderRadius: "50%",
        background: "var(--brand)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 1px 2px rgba(0,0,0,0.3)",
      }}
    >
      <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M2 6.5L5 9L10 3.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function FailedBadge() {
  return (
    <div
      style={{
        position: "absolute",
        bottom: 2,
        right: 2,
        width: 18,
        height: 18,
        borderRadius: "50%",
        background: "#E53935",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 1px 2px rgba(0,0,0,0.3)",
      }}
      aria-hidden="true"
    >
      <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
        <path d="M3 3L9 9M9 3L3 9" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

/** Plain base64 (no "data:" prefix) of a file. */
function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

const PHOTOS_KEY = "jodii:photos"; // every added photo, so they are still there after Back / reload

function base64ToFile(b64: string, i: number): File {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
  return new File([bytes], `photo-${i}.jpg`, { type: "image/jpeg" });
}

function uniqueId() {
  return Math.random().toString(36).slice(2);
}

export function PhotoUploader({ forceSkip, copy, gender: defaultGender, next = "/jodi-ai" }: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  // the avatar in the empty frame matches the gender picked on register/1 ("0" = female)
  const [gender, setGender] = useState(defaultGender);
  useEffect(() => {
    try {
      const g = JSON.parse(sessionStorage.getItem("jodii:p1") ?? "{}").gender;
      if (g === "0") setGender("female");
      else if (g === "1") setGender("male");
    } catch {
      /* keep the default */
    }
  }, []);

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);

  // Track latest photos in a ref so the unmount cleanup can revoke URLs
  // for whatever is in state at unmount time, not whatever was there at mount.
  const photosRef = useRef<Photo[]>(photos);
  useEffect(() => { photosRef.current = photos; }, [photos]);

  // Bring back the photos added earlier (Back from the next page, reload).
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    if (next === "/jodi-ai") {
      try {
        const saved = JSON.parse(sessionStorage.getItem(PHOTOS_KEY) ?? "[]") as { b64: string; done: boolean }[];
        const list: Photo[] = saved.slice(0, MAX_PHOTOS).map((it, i) => {
          const file = base64ToFile(it.b64, i);
          return { id: uniqueId(), file, thumbnailUrl: URL.createObjectURL(file), uploadStatus: it.done ? "done" : "queued" };
        });
        if (list.length > 0) {
          setPhotos(list);
          if (list.every((p) => p.uploadStatus === "done")) setPhase("complete");
        }
      } catch {
        /* nothing saved */
      }
    }
    setRestored(true);
  }, [next]);

  // Keep every photo (and whether it is already uploaded) for the next visit.
  useEffect(() => {
    if (!restored || next !== "/jodi-ai") return;
    if (photos.some((p) => p.uploadStatus === "preparing")) return;
    const ready = photos.filter((p) => p.file);
    if (ready.length === 0) {
      if (photos.length === 0) sessionStorage.removeItem(PHOTOS_KEY);
      return;
    }
    let cancelled = false;
    void Promise.all(ready.map((p) => fileToBase64(p.file!).then((b64) => ({ b64, done: p.uploadStatus === "done" })))).then((items) => {
      if (cancelled) return;
      try {
        sessionStorage.setItem(PHOTOS_KEY, JSON.stringify(items));
      } catch {
        /* storage full: skip */
      }
    });
    return () => {
      cancelled = true;
    };
  }, [photos, restored, next]);

  // The profile picture goes to the onboarding API as base64 ("photo"),
  // so keep the current one in sessionStorage. Removed with the photo.
  const photoFile = photos[0]?.file ?? null;
  useEffect(() => {
    if (!photoFile) {
      // From Edit profile (custom `next`) the saved photo stays until a new one is picked.
      if (photosRef.current.length === 0 && next === "/jodi-ai") sessionStorage.removeItem(PHOTO_KEY);
      return;
    }
    let cancelled = false;
    void fileToBase64(photoFile).then((b64) => {
      if (cancelled) return;
      try {
        sessionStorage.setItem(PHOTO_KEY, b64);
      } catch (e) {
        console.warn("[jodii] couldn't keep the photo for the onboarding API", e);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [photoFile, next]);

  // Synchronous re-entry guard for the Continue button. State-driven
  // `phase === "uploading"` works for the steady-state case, but two pointer
  // events dispatched in the same tick (some touchscreens, accessibility
  // tools) can both observe the stale "idle" closure before React flushes —
  // we want exactly one startUploads in flight.
  const uploadingRef = useRef(false);

  // Same guard for handleFiles. If the picker reopens while a previous
  // batch is still resizing in the worker, the second call would race the
  // first on photosRef. Cheaper to drop the second invocation than to
  // reason about interleaved state.
  const preparingRef = useRef(false);

  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => {
        if (p.thumbnailUrl) URL.revokeObjectURL(p.thumbnailUrl);
      });
    };
  }, []);

  const handleFiles = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (preparingRef.current) return;
    // Read from the ref, not the closure, so the count reflects state
    // committed up to this synchronous moment.
    const currentCount = photosRef.current.length;
    const remaining = MAX_PHOTOS - currentCount;
    if (remaining <= 0) {
      setError(copy.maxPhotosError);
      return;
    }
    const exceeded = files.length > remaining;
    const toAdd = Array.from(files).slice(0, remaining);

    setError(exceeded ? copy.maxPhotosError : null);

    // Insert N placeholder photos synchronously. The grid renders this batch
    // immediately — the user sees N gray tiles with spinners within the
    // same paint, instead of a dim overlay over the avatar that gives no
    // signal until resize finishes. This is the single biggest perceived
    // fix for the Android freeze: we never hide the page behind nothing.
    const placeholders: Photo[] = toAdd.map(() => ({
      id: uniqueId(),
      file: null,
      thumbnailUrl: null,
      uploadStatus: "preparing",
    }));
    // Cap at write time in case any other path could push past MAX_PHOTOS.
    setPhotos((prev) => [...prev, ...placeholders].slice(0, MAX_PHOTOS));
    // Adding new photos after uploads completed means there's fresh work
    // to do — drop back to "idle" so Continue can re-trigger uploads.
    setPhase((p) => (p === "complete" ? "idle" : p));

    preparingRef.current = true;
    try {
      // Sequential per photo. The resize worker handles one request at a
      // time anyway; parallel postMessages would just queue inside the
      // worker. Sequential keeps per-photo state machine simple.
      for (let i = 0; i < toAdd.length; i++) {
        const file = toAdd[i];
        const placeholder = placeholders[i];
        if (!file || !placeholder) continue;

        let prepared: PreparedImage | null = null;
        try {
          prepared = await resizeImageToJpeg(file);
        } catch {
          // Resize failed (timeout, decode error, OOM in worker). Mark the
          // tile failed so the queue keeps draining — failures no longer
          // cascade. User can trash and re-pick.
          prepared = null;
        }

        if (prepared) {
          const thumbnailUrl = URL.createObjectURL(prepared.thumbnail);
          setPhotos((prev) => {
            const idx = prev.findIndex((p) => p.id === placeholder.id);
            if (idx < 0) {
              // Tile was removed while resize ran — discard the result.
              URL.revokeObjectURL(thumbnailUrl);
              return prev;
            }
            const next = prev.slice();
            next[idx] = {
              ...prev[idx]!,
              file: prepared!.upload,
              thumbnailUrl,
              uploadStatus: "queued",
            };
            return next;
          });
        } else {
          setPhotos((prev) => {
            const idx = prev.findIndex((p) => p.id === placeholder.id);
            if (idx < 0) return prev;
            const next = prev.slice();
            next[idx] = { ...prev[idx]!, uploadStatus: "failed" };
            return next;
          });
        }

        // Yield to the event loop so the browser can paint the updated
        // tile before we start the next request.
        await new Promise((r) => setTimeout(r, 0));
      }
    } finally {
      preparingRef.current = false;
    }
  }, [copy.maxPhotosError]);

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    void handleFiles(e.target.files);
    // reset so same file can be re-selected
    e.target.value = "";
  }

  function removePhoto(id: string) {
    setPhotos((prev) => {
      const photo = prev.find((p) => p.id === id);
      if (photo?.thumbnailUrl) URL.revokeObjectURL(photo.thumbnailUrl);
      return prev.filter((p) => p.id !== id);
    });
    // Removing a failed photo in complete phase means the user wants to retry
    // — drop to idle so Continue can re-trigger uploads (skipping already-done
    // photos).
    setPhase((p) => (p === "complete" ? "idle" : p));
    setError(null);
  }

  function setPhotoStatus(id: string, status: UploadStatus) {
    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, uploadStatus: status } : p)));
  }

  async function uploadOne(
    photo: Photo,
    additional: boolean,
    signal: AbortSignal,
  ): Promise<"done" | "failed"> {
    if (!photo.file) return "failed";
    const fd = new FormData();
    fd.append("photo", photo.file);
    if (additional) fd.append("additional", "true");
    try {
      const res = await fetch("/api/photo/upload", { method: "POST", body: fd, signal });
      if (!res.ok) return "failed";
      const data = (await res.json()) as {
        status: "VALID" | "PENDING" | "REJECTED";
        reason?: PhotoRejectionReason;
      };
      if (data.status === "REJECTED") {
        // Surface only the primary photo's rejection reason; non-primary
        // rejections quietly mark the tile failed so the inline error doesn't
        // mislead the user about which photo was rejected.
        if (!additional) setError(copy.rejectionByReason[data.reason ?? "other"]);
        return "failed";
      }
      return "done";
    } catch {
      // AbortError (per-photo OR umbrella timeout) and network errors are all
      // treated as failures here.
      return "failed";
    }
  }

  async function startUploads() {
    setPhase("uploading");
    setError(null);

    // Photos still preparing (resize in flight) and ones with no file
    // (resize failed) can't be uploaded. Only ready or previously-failed
    // tiles get sent — already-done ones are preserved across retry.
    const toUpload = photos.filter(
      (p) => p.file !== null && p.uploadStatus !== "done" && p.uploadStatus !== "preparing",
    );
    toUpload.forEach((p) => setPhotoStatus(p.id, "uploading"));

    // Capture the primary photo's id ONCE here so the per-task `isAdditional`
    // check doesn't depend on the outer `photos` array changing later.
    const primaryId = photos[0]?.id;

    const startedAt = Date.now();
    const umbrella = new AbortController();
    const umbrellaTimer = setTimeout(() => umbrella.abort(), OVERALL_TIMEOUT_MS);

    // Backgrounding the tab (PWA on iOS/Android) pauses setTimeout, so the
    // umbrella timer may never fire while the page is hidden. When the user
    // returns to the foreground past the deadline, the in-flight fetches are
    // typically already dead — force-abort so the UI doesn't hang forever.
    const onVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - startedAt >= OVERALL_TIMEOUT_MS
      ) {
        umbrella.abort();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    let results: ("done" | "failed")[] = [];
    try {
      const tasks = toUpload.map(async (p) => {
        const isAdditional = p.id !== primaryId;

        // Per-photo controller forwards the umbrella signal so a single 20s
        // abort cancels every in-flight fetch at once, without losing the 10s
        // per-photo cap.
        const perPhoto = new AbortController();
        const perPhotoTimer = setTimeout(() => perPhoto.abort(), UPLOAD_TIMEOUT_MS);
        const onUmbrellaAbort = () => perPhoto.abort();
        umbrella.signal.addEventListener("abort", onUmbrellaAbort);

        try {
          const result = await uploadOne(p, isAdditional, perPhoto.signal);
          setPhotoStatus(p.id, result);
          return result;
        } finally {
          clearTimeout(perPhotoTimer);
          umbrella.signal.removeEventListener("abort", onUmbrellaAbort);
        }
      });

      // Settles as soon as all per-photo fetches resolve — finishing in 6s
      // does NOT wait for the 20s umbrella. If one is still in flight at 20s,
      // the umbrella aborts and Promise.all settles immediately after.
      results = await Promise.all(tasks);
    } finally {
      clearTimeout(umbrellaTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    }

    // If everything failed, surface a generic error so the user has a clear
    // explanation alongside the red crosses. Don't overwrite a more specific
    // rejection message that uploadOne may have already set for the primary.
    const successes = results.filter((r) => r === "done").length;
    if (successes === 0) {
      setError((existing) => existing ?? copy.uploadError);
    }

    setPhase("complete");
    // everything uploaded fine: go on straight away (no second Continue tap)
    if (successes > 0 && successes === results.length) router.push(next);
  }

  function handleContinue() {
    if (uploadingRef.current || phase === "uploading") return;
    if (phase === "idle") {
      if (photos.length === 0) return;
      uploadingRef.current = true;
      void startUploads().finally(() => {
        uploadingRef.current = false;
      });
      return;
    }
    // phase === "complete" — only reachable when ≥1 photo is "done"
    // (button is disabled otherwise). Navigate forward.
    router.push(next);
  }

  const openPicker = () => inputRef.current?.click();
  const [cameraOpen, setCameraOpen] = useState(false);
  const openCamera = () => setCameraOpen(true);
  // no camera / permission problem: the phone camera input, which falls back to the picker
  const cameraUnavailable = useCallback(() => {
    setCameraOpen(false);
    cameraRef.current?.click();
  }, []);
  function addSelfie(file: File) {
    setCameraOpen(false);
    const dt = new DataTransfer();
    dt.items.add(file);
    void handleFiles(dt.files);
  }

  // ─── Grid layout ────────────────────────────────────────────────────────────
  // 3-column CSS grid. Photo[0] spans 2 cols × 2 rows (≈204×204).
  // Photos[1-5] occupy remaining small cells.
  // Empty slots render "Add Photos +" buttons (up to MAX_PHOTOS).

  const CELL_SMALL = 98;      // px — small cell size
  const CELL_GAP = 8;         // px — gap between cells
  // large cell = 2*CELL_SMALL + GAP = 204px

  const isLargeSlot = () => false; // every tile is the same small square

  // Continue is enabled when:
  //  - idle with ≥1 photo selected (click → start uploads)
  //  - complete with ≥1 photo done   (click → /jodi-ai)
  // It's disabled while uploading or when 0 photos succeeded.
  const successCount = photos.filter((p) => p.uploadStatus === "done").length;
  const anyPreparing = photos.some((p) => p.uploadStatus === "preparing");
  const continueDisabled =
    anyPreparing ||
    phase === "uploading" ||
    photos.length === 0 ||
    (phase === "complete" && successCount === 0);

  const ARCH_RADIUS = "12px";
  const renderSlot = (slotIndex: number) => {

              const slotStyle: React.CSSProperties = { position: "relative", width: "100%", height: "100%" };
    const photo = photos[slotIndex];
              const large = isLargeSlot();
              const first = slotIndex === 0;
              const trashSize = large ? 32 : 24;

              if (photo) {
                const status = photo.uploadStatus;
                // Trash is hidden while uploads run, and hidden on tiles that
                // already succeeded (server-committed). It stays available on
                // failed/queued tiles in the complete phase so the user can
                // delete-and-retry, AND on preparing tiles so the user can
                // cancel a resize that's taking too long.
                const showTrash =
                  photos.length > 1 && // at least one photo always stays
                  (phase === "idle" ||
                    (phase === "complete" && status !== "done"));

                return (
                  <div key={photo.id} style={{ ...slotStyle }}>
                    {/* Placeholder shell — gray square. Visible behind any
                        <img> too (during decode), and used on its own when
                        the photo is still preparing or its resize failed. */}
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: "#E6E6E6",
                        borderRadius: large ? ARCH_RADIUS : "12px",
                        border: "none",
                        boxSizing: "border-box",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                      role={photo.thumbnailUrl ? undefined : "status"}
                      aria-label={photo.thumbnailUrl ? undefined : copy.preparing}
                    >
                      {/* Centered spinner while the photo is preparing.
                          Dark color because the placeholder is light gray —
                          the default white spinner would be invisible. */}
                      {status === "preparing" && (
                        <Spinner size={large ? 32 : 20} color="#666" />
                      )}
                    </div>

                    {/* Photo — only after resize completes. Explicit
                        width/height + decoding=async + loading=lazy keep
                        Android Chrome from sync-decoding on layout. */}
                    {photo.thumbnailUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photo.thumbnailUrl}
                        alt={copy.previewAlt}
                        width={large ? 320 : CELL_SMALL}
                        height={large ? 427 : CELL_SMALL}
                        decoding="async"
                        loading="lazy"
                        style={{
                          position: "relative",
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          borderRadius: large ? ARCH_RADIUS : "12px",
                          display: "block",
                          border: "none",
                          boxSizing: "border-box",
                        }}
                      />
                    )}

                    {/* Upload spinner overlay */}
                    {status === "uploading" && (
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: "rgba(0,0,0,0.35)",
                          borderRadius: large ? ARCH_RADIUS : "12px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Spinner size={large ? 32 : 20} />
                      </div>
                    )}

                    {/* "Profile Picture" badge on first photo */}
                    {first && (
                      <div className="ph-ribbon">
                        {copy.profilePictureBadge}
                      </div>
                    )}

                    {/* Upload-result badges */}
                    {status === "done" && <CheckBadge />}
                    {status === "failed" && <FailedBadge />}

                    {/* Trash button — conditional on phase + status */}
                    {showTrash && (
                      <button
                        type="button"
                        aria-label={copy.removePhotoLabel}
                        onClick={() => removePhoto(photo.id)}
                        style={{
                          position: "absolute",
                          bottom: 4,
                          right: 4,
                          width: trashSize,
                          height: trashSize,
                          background: "rgba(255,255,255,0.92)",
                          border: "none",
                          borderRadius: "50%",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#333",
                          padding: 0,
                          boxShadow: "0 1px 4px rgba(0,0,0,0.18)",
                        }}
                      >
                        <TrashIcon />
                      </button>
                    )}
                  </div>
                );
              }

              // Empty slot — show "Add Photos +" only when not actively
              // uploading, not currently preparing any other tile, and
              // there's room. Hiding while another tile is preparing
              // prevents the picker → re-entrance-guard silent drop when
              // an impatient user taps "+" before the previous resize
              // finishes (single-select means this is the natural
              // cadence). After the complete phase the user may still
              // want to add replacements for failed photos, so we keep
              // them visible there.
              if (phase !== "uploading" && !anyPreparing && photos.length < MAX_PHOTOS) {
                return (
                  <button
                    key={`empty-${slotIndex}`}
                    type="button"
                    onClick={openPicker}
                    style={{
                      ...slotStyle,
                      background: "#fafafa",
                      border: "1.5px dashed #cfcfcf",
                      borderRadius: large ? ARCH_RADIUS : "12px",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "4px",
                      color: "#777",
                      fontSize: "10px",
                      fontFamily: "inherit",
                      fontWeight: 500,
                      width: "100%",
                      height: "100%",
                      padding: 0,
                    }}
                  >
                    <PlusIcon />
                    {large ? (
                      <span style={{ fontSize: "12px" }}>{copy.addPhotosLarge}</span>
                    ) : (
                      <span>{copy.addPhotosSmall}</span>
                    )}
                  </button>
                );
              }

              // All 6 filled — no empty slot shown
              return null;
  };

  if (forceSkip) {
    return (
      <div className="cta-bar">
        <div>
          <button type="button" className="btn-primary" style={{ width: "100%" }} onClick={() => router.push(next)}>
            {copy.continuePhoto}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{`@keyframes photo-spinner-rotate { to { transform: rotate(360deg); } }`}</style>

      {/* Single-photo picker on every open. The HTML spec doesn't expose a
          way to cap multi-select count, and Android pickers were silently
          dropping the "Extras were ignored" message users needed to see when
          they over-picked. One-at-a-time is the only flow that works
          predictably across iOS Safari, Android Chrome, and the Android
          Photo Picker variants. Users click "+" again to add more. */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={handleInputChange}
      />
      {/* Same flow, but phones open the front camera straight away. */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="user"
        style={{ display: "none" }}
        onChange={handleInputChange}
      />

      {cameraOpen && (
        <CameraSheet onPhoto={addSelfie} onClose={() => setCameraOpen(false)} onUnavailable={cameraUnavailable} />
      )}

      {/* ── Initial state: arch frame with the avatar ── */}
      {photos.length === 0 && (
        <>
          <div className="ph-stage">
            <button type="button" className="ph-banner" onClick={openPicker} aria-label={copy.addPhoto}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/photo/show-the-real-you.png" alt="" />
            </button>
          </div>

          <div className="ph-tips-card">
            <p className="ph-tips-title">{copy.tipsTitle}</p>
            <ul className="ph-tips">
              {copy.tips.map((tip, i) => (
                <li key={tip}>
                  <TipIcon i={i} />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="ph-privacy">
            <LockIcon /> {copy.privacy}
          </p>

          {error && (
            <p style={{ color: "var(--color-error)", fontSize: "14px", textAlign: "center", marginBottom: "16px" }}>
              {error}
            </p>
          )}

          <div className="cta-bar ph-cta">
            <div className="ph-cta-row">
              <button type="button" className="btn-primary" onClick={openCamera}>
                <BtnIcon kind="camera" />
                <span>{copy.takeSelfie}</span>
              </button>
              <button type="button" className="btn-secondary" onClick={openPicker}>
                <BtnIcon kind="gallery" />
                <span>{copy.fromGallery}</span>
              </button>
            </div>
            <button type="button" className="ph-later" onClick={() => router.push(next)}>
              {copy.skip}
            </button>
          </div>
        </>
      )}

      {/* ── Grid state: photos added ── */}
      {photos.length > 0 && (
        <>
          <div className="ph-grid">
            {Array.from({ length: Math.min(photos.length + 1, MAX_PHOTOS) }, (_, i) => (
              <div className="ph-cell" key={photos[i]?.id ?? `add-${i}`}>
                {renderSlot(i)}
              </div>
            ))}
          </div>

          {error && (
            <p style={{ color: "var(--color-error)", fontSize: "14px", textAlign: "center", marginTop: "16px" }}>
              {error}
            </p>
          )}

          {/* CTA bar */}
          <div className="cta-bar">
            <button
              type="button"
              className={`btn-primary${phase === "uploading" ? " ph-continue-busy" : ""}`}
              disabled={continueDisabled}
              aria-busy={phase === "uploading"}
              onClick={handleContinue}
            >
              {phase === "uploading" ? <Spinner size={22} /> : copy.gridContinue}
            </button>

            {/* Skip is the escape hatch when the user can't make progress.
                Hidden while uploads are in flight, and hidden once at least
                one photo has succeeded — at that point Continue is the right
                path forward, not skip. */}
          </div>
        </>
      )}
    </>
  );
}

function CameraIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </svg>
  );
}

function TipIcon({ i }: { i: number }) {
  const common = { width: 26, height: 26, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (i === 0)
    return (
      <svg {...common}>
        <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
        <circle cx="12" cy="11" r="3.2" />
        <path d="M9.5 15.5c.7.6 1.5.9 2.5.9s1.8-.3 2.5-.9" />
      </svg>
    );
  if (i === 1)
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7" />
    </svg>
  );
}

function BtnIcon({ kind }: { kind: "camera" | "gallery" }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === "camera" ? (
        <>
          <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
          <circle cx="12" cy="13" r="3.5" />
        </>
      ) : (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="1.6" />
          <path d="m21 16-5-5-8 9" />
        </>
      )}
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
