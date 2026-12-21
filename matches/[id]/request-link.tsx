"use client";

import { useState } from "react";

import { t } from "@/lib/t";

// "Request her to add horoscope" (and similar requests): tapping sends the
// request (simulated: no backend yet), confirms it in a toast and turns the
// link into a "Requested" note so it cannot be sent twice.
export function RequestLink({ label, onSent }: { label: string; onSent?: (message: string) => void }) {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <p className="profile-detail-requested">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3.5 8.5 6.5 11.5 12.5 4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {t("profile.request.sent")}
      </p>
    );
  }
  return (
    <button
      type="button"
      className="profile-detail-link"
      onClick={() => {
        setSent(true);
        onSent?.(t("profile.request.toast"));
      }}
    >
      {label}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/profile/icon-chevron.svg" alt="" aria-hidden="true" />
    </button>
  );
}
