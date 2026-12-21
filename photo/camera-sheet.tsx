"use client";

import { useEffect, useRef, useState } from "react";

// Full-screen front camera for "Take a selfie": live preview, shutter,
// then Retake / Use photo. Works on desktop too (a plain <input capture>
// only opens the camera on phones).
export function CameraSheet({
  onPhoto,
  onClose,
  onUnavailable,
}: {
  onPhoto: (file: File) => void;
  onClose: () => void;
  /** No camera or permission denied: fall back to the file picker. */
  onUnavailable: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shot, setShot] = useState<{ url: string; file: File } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      onUnavailable();
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        const v = videoRef.current;
        if (v) {
          v.srcObject = stream;
          void v.play().catch(() => {});
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        const name = (e as { name?: string })?.name;
        setError(
          name === "NotAllowedError" || name === "SecurityError"
            ? "Camera access is blocked. Allow the camera for this site, or pick a photo from your gallery."
            : "We couldn't open your camera. You can pick a photo from your gallery instead.",
        );
      });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [onUnavailable]);

  // free the preview URL when it is replaced or the sheet closes
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  function capture() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    // mirror, so the photo looks like the preview the user saw
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0, c.width, c.height);
    c.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `selfie-${Date.now()}.jpg`, { type: "image/jpeg" });
        setShot({ url: URL.createObjectURL(blob), file });
      },
      "image/jpeg",
      0.92,
    );
  }

  return (
    <div className="cam-sheet" role="dialog" aria-modal="true" aria-label="Take a selfie">
      <div className="cam-view">
        <video
          ref={videoRef}
          playsInline
          muted
          onLoadedData={() => setReady(true)}
          style={{ visibility: shot ? "hidden" : "visible" }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shot && <img src={shot.url} alt="Your selfie" />}
        {!shot && ready && <div className="cam-guide" aria-hidden="true" />}
        {!ready && !error && <p className="cam-msg">Opening camera…</p>}
        {error && <p className="cam-msg" role="alert">{error}</p>}
      </div>

      <div className="cam-bar">
        {shot ? (
          <>
            <button type="button" className="cam-text-btn" onClick={() => setShot(null)}>
              Retake
            </button>
            <button type="button" className="btn-primary cam-use" onClick={() => onPhoto(shot.file)}>
              Use photo
            </button>
          </>
        ) : (
          <>
            <button type="button" className="cam-text-btn" onClick={onClose}>
              Cancel
            </button>
            {error ? (
              <button type="button" className="btn-primary cam-use" onClick={onUnavailable}>
                From gallery
              </button>
            ) : (
              <button type="button" className="cam-shutter" onClick={capture} disabled={!ready} aria-label="Take photo" />
            )}
            <span className="cam-spacer" />
          </>
        )}
      </div>
    </div>
  );
}
