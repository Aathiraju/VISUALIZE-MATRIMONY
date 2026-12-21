"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { t } from "@/lib/t";

// Shared pieces of the Menu screens: one icon style and the bottom sheet.

const ICONS = {
  photo: <><rect x="3" y="5.5" width="18" height="14" rx="2.5" /><circle cx="12" cy="12.5" r="3.3" /><path d="M8.5 5.5 10 3.5h4l1.5 2" /></>,
  pin: <><path d="M12 21s-6.5-5.8-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.2-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  logout: <><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M10 16l-4-4 4-4M6 12h10" /></>,
  trash: <><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.5a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  chevron: <path d="m9.5 6 6 6-6 6" />,
  back: <path d="m14.5 6-6 6 6 6" />,
  camera: <><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" /><circle cx="12" cy="12.8" r="3.2" /></>,
  // photos + intro video: a frame with a play mark and a small mountain
  media: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="m10.2 8.8 4.6 2.7-4.6 2.7z" /><path d="m3.5 17.5 4-3.5 3 2.5" /></>,
  user: <><circle cx="12" cy="8" r="3.8" /><path d="M4.5 20.5c.6-3.8 3.6-6.2 7.5-6.2s6.9 2.4 7.5 6.2" /></>,
};
export type IconName = keyof typeof ICONS;

export const Icon = ({ name, size = 22, width = 1.6 }: { name: IconName; size?: number; width?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

/** Esc closes, focus moves into the sheet, the page behind stays put. */
export function useSheetBehaviour(onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return panelRef;
}

export function BottomSheet({
  title,
  subtitle,
  onClose,
  footer,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const panelRef = useSheetBehaviour(onClose);
  return (
    <div className="menu-backdrop" onClick={onClose}>
      <div
        className="menu-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="menu-grip" aria-hidden="true" />
        <div className="menu-sheet-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="menu-close" onClick={onClose} aria-label={t("menu.close")}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="menu-sheet-body">{children}</div>
        {footer && <div className="menu-sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** A tappable list of choices with a round check, used by privacy and the profile editor. */
export function OptionList({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { value: string; title: string; hint?: string }[];
  value: string;
  onPick: (v: string) => void;
}) {
  return (
    <div className="menu-options" role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on} className={`menu-option${on ? " is-on" : ""}`} onClick={() => onPick(o.value)}>
            <span className="menu-option-text">
              <span>{o.title}</span>
              {o.hint && <small>{o.hint}</small>}
            </span>
            <span className="menu-radio" aria-hidden="true">{on && <Icon name="check" size={14} width={2.4} />}</span>
          </button>
        );
      })}
    </div>
  );
}
