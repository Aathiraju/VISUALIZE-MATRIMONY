"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

// A small toast above the bottom nav. `show` replaces any toast on screen.
// Announced politely to screen readers.

type Toast = { id: number; message: ReactNode; action?: { label: string; href: string } };

const DURATION_MS = 2400;

export function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((message: ReactNode, action?: Toast["action"]) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, action });
    timer.current = setTimeout(() => setToast(null), DURATION_MS);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const node = (
    <div className="matches-toast-region" role="status" aria-live="polite">
      {toast && (
        <div className="matches-toast" key={toast.id}>
          <span className="matches-toast-text">{toast.message}</span>
          {toast.action && (
            <a className="matches-toast-action" href={toast.action.href}>
              {toast.action.label}
            </a>
          )}
        </div>
      )}
    </div>
  );

  return { show, node };
}
