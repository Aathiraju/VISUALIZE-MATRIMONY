"use client";

import { useEffect, useRef } from "react";

// Bottom sheet from "Make a reel": ask the match to make a reel together.
// Sending is UI only for now (the parent marks the card as requested).
export function ReelRequestSheet({
  name,
  onSend,
  onClose,
}: {
  name: string;
  onSend: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus();
    };
  }, [onClose]);

  return (
    <div className="ic-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="ic-sheet reel-req-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reel-req-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="reel-req-art" aria-hidden="true">
          <span className="reel-req-bubble is-me">🙂</span>
          <span className="reel-req-film">🎬</span>
          <span className="reel-req-bubble is-them">😊</span>
        </div>
        <h2 id="reel-req-title" className="ic-title">
          Make a reel with {name}?
        </h2>
        <p className="ic-desc">
          We&apos;ll send {name} a request to star in a reel with you. Lights, camera… romance! 💌
        </p>
        <button type="button" className="btn-primary ic-cta" onClick={onSend}>
          Send request
        </button>
        <button type="button" className="reel-req-later" onClick={onClose}>
          Not now
        </button>
      </div>
    </div>
  );
}
