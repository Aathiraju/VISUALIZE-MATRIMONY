"use client";

import { useEffect, useRef, useState } from "react";

// Hides the always-on page scrollbar and shows a thin thumb only while the
// page is scrolling ("flash" scrollbar, like on phones). It fades out ~0.9s
// after scrolling stops. Purely visual: it does not capture clicks or drags.
export function FlashScrollbar() {
  const [thumb, setThumb] = useState({ top: 0, height: 0, visible: false });
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("flash-scroll");

    const measure = (show: boolean) => {
      const view = window.innerHeight;
      const full = root.scrollHeight;
      if (full <= view + 1) {
        setThumb((t) => ({ ...t, visible: false, height: 0 }));
        return;
      }
      const height = Math.max(36, (view * view) / full);
      const top = (window.scrollY / (full - view)) * (view - height);
      setThumb({ top, height, visible: show });
      if (show) {
        if (hideTimer.current) clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(() => setThumb((t) => ({ ...t, visible: false })), 900);
      }
    };
    const onScroll = () => measure(true);
    const onResize = () => measure(false);
    measure(false);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      root.classList.remove("flash-scroll");
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  if (thumb.height === 0) return null;
  return (
    <span
      className={`flash-thumb${thumb.visible ? " is-visible" : ""}`}
      style={{ height: thumb.height, transform: `translateY(${thumb.top}px)` }}
      aria-hidden="true"
    />
  );
}
