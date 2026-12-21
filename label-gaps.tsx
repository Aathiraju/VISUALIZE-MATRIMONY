"use client";

import { useEffect } from "react";

// Sets --lbl-w on every .field: the width of its label text on the border, so
// the gap cut in the border behind the label fits any text ("Name", "Date of birth"...).
export function LabelGaps() {
  useEffect(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const apply = () => {
      raf = 0;
      document.querySelectorAll<HTMLElement>(".field").forEach((field) => {
        const label = field.querySelector<HTMLElement>(":scope > label");
        if (!label) return;
        const text = label.dataset.float ?? label.textContent ?? "";
        const cs = getComputedStyle(label);
        ctx.font = `400 12px ${cs.fontFamily}`;
        const w = Math.ceil(ctx.measureText(text).width) + 10;
        if (field.style.getPropertyValue("--lbl-w") !== `${w}px`) field.style.setProperty("--lbl-w", `${w}px`);
      });
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };

    schedule();
    void document.fonts?.ready.then(schedule);
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      mo.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
