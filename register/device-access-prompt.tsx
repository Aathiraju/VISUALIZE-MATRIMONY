"use client";

import { useEffect, useState } from "react";

import { type Device, type DeviceState, queryDevice, requestDevice } from "@/app/menu/device-access";

// Shown when "How would you introduce yourself?" is continued: asks for the
// phone camera (+ mic, for the intro video) and location before moving on.
// "Allow access" opens the browser's own prompts one after the other; the
// flow goes on whatever the answer ("Not now" skips). Nothing is recorded.

const ITEMS: { d: Device; title: string; text: string }[] = [
  { d: "camera", title: "Camera & microphone", text: "To record your intro video and take profile photos." },
  { d: "location", title: "Location", text: "To show matches near you and build your Location match report." },
];

const Icon = ({ d }: { d: Device }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d === "camera" ? (
      <>
        <rect x="2.5" y="6.5" width="13" height="11" rx="2.5" />
        <path d="m15.5 10.5 6-3.5v10l-6-3.5" />
      </>
    ) : (
      <>
        <path d="M12 21s-6.5-5.8-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.2-6.5 11-6.5 11z" />
        <circle cx="12" cy="10" r="2.3" />
      </>
    )}
  </svg>
);

const allowed = (s?: DeviceState) => s === "granted" || s === "unsupported";

/** Resolves true when both are already allowed (no need to show the prompt). */
export async function devicesReady(): Promise<boolean> {
  const [c, l] = await Promise.all([queryDevice("camera"), queryDevice("location")]);
  return allowed(c) && allowed(l);
}

export function DeviceAccessPrompt({ onDone }: { onDone: () => void }) {
  const [state, setState] = useState<Partial<Record<Device, DeviceState>>>({});
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    void Promise.all(ITEMS.map(({ d }) => queryDevice(d))).then(([camera, location]) => setState({ camera, location }));
  }, []);

  async function allow() {
    setBusy(true);
    const next = { ...state };
    for (const { d } of ITEMS) {
      if (allowed(next[d])) continue;
      next[d] = await requestDevice(d); // one browser prompt at a time
      setState({ ...next });
    }
    setBusy(false);
    setAsked(true);
    if (ITEMS.every(({ d }) => allowed(next[d]))) setTimeout(onDone, 500); // show the ticks for a moment
  }

  const blocked = ITEMS.some(({ d }) => state[d] === "denied");

  return (
    <div className="da-backdrop" role="presentation">
      <div className="da-card" role="dialog" aria-modal="true" aria-labelledby="da-title" aria-describedby="da-desc">
        <span className="da-hero" aria-hidden="true">
          <Icon d="camera" />
          <Icon d="location" />
        </span>
        <h2 id="da-title" className="da-title">Allow device access</h2>
        <p id="da-desc" className="da-desc">Vision Jodii needs these to create your intro video and find matches near you.</p>
        <ul className="da-list">
          {ITEMS.map(({ d, title, text }) => {
            const s = state[d];
            return (
              <li key={d} className={`da-row${allowed(s) && s !== "unsupported" ? " is-on" : s === "denied" ? " is-off" : ""}`}>
                <span className="da-icon"><Icon d={d} /></span>
                <span className="da-text">
                  <b>{title}</b>
                  <span>{text}</span>
                </span>
                <span className="da-state">
                  {s === "granted" ? "Allowed" : s === "denied" ? "Blocked" : s === "unsupported" ? "N/A" : ""}
                </span>
              </li>
            );
          })}
        </ul>
        {blocked && asked && (
          <p className="da-hint">Blocked access can be turned on in your browser&apos;s site settings. You can continue for now.</p>
        )}
        {asked && !ITEMS.every(({ d }) => allowed(state[d])) ? (
          <button type="button" className="btn-primary da-cta" onClick={onDone}>
            Continue
          </button>
        ) : (
          <button type="button" className="btn-primary da-cta" onClick={allow} disabled={busy}>
            {busy ? "Waiting for your answer…" : "Allow access"}
          </button>
        )}
        {!asked && (
          <button type="button" className="da-skip" onClick={onDone} disabled={busy}>
            Not now
          </button>
        )}
      </div>
    </div>
  );
}
