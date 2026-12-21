"use client";

import type { ProfileRole } from "@/lib/profile-role";
import { BrandWordmark } from "@/app/ui/brand-wordmark";
import { LANGUAGE_OPTIONS, type IntroLanguage } from "@/lib/intro-prompts";

import { LockIcon } from "./icons";
import s from "./record-intro.module.css";

type Props = {
  name?: string;
  /** Set when the profile is for someone else: the video must show that person. */
  recordingFor: ProfileRole | null;
  lang: IntroLanguage;
  onLangChange: (lang: IntroLanguage) => void;
  onStart: () => void;
  /** Back to the previous onboarding screen. */
  onBack: () => void;
};

export function VideoIntroWelcome({ name, recordingFor, lang, onLangChange, onStart, onBack }: Props) {

  return (
    <div className={`${s.page} ri-root`}>
      <header className="onb-header">
        {/* Plain <img>, like the rest of the app: PNG loads in the WhatsApp WebView. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <BrandWordmark className={s.logo} />
      </header>

      <main className={`screen ${s.screenEnter}`} style={{ paddingBottom: 96 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/record-intro-hero.png"
          alt="Two people recording selfie introduction videos on their phones"
          width={1536}
          height={1024}
          className={s.heroImg}
        />

        <h1 className={`${s.title} ${s.centerText}`}>Let them meet the real you</h1>
        <p className={`${s.lead} ${s.centerText}`} style={{ textWrap: "wrap" }}>Go beyond photos. Introduce yourself<br />in your own words.</p>

        <ul className={s.tips}>
          <li>We&rsquo;ll show you what to say, one topic at a time</li>
          <li>Review or retake before sharing</li>
        </ul>

        {recordingFor && recordingFor !== "self" ? (
          <p className={s.note}>
            Please hand the phone to {name ?? "the person this profile is for"}. They should be the one on camera.
          </p>
        ) : null}

        <fieldset className={s.field} style={{ border: 0, padding: 0 }}>
          <legend className={s.fieldLabel}>Choose your language</legend>
          <div className={s.segmented}>
            {LANGUAGE_OPTIONS.map((o) => (
              <label key={o.value} className={`${s.segOption} ${o.value === "ta" ? s.ta : ""}`} lang={o.lang}>
                <input
                  type="radio"
                  name="prompt-language"
                  value={o.value}
                  checked={lang === o.value}
                  onChange={() => onLangChange(o.value)}
                />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>

        <p className={s.privacy}>
          <LockIcon />
          <span>Your video is shared only after your approval.</span>
        </p>
      </main>

      <div className="cta-bar">
        <div className={s.ctaRow}>
          <button type="button" className="btn-secondary" onClick={onBack}>
            Back
          </button>
          <button type="button" className="btn-primary" onClick={onStart}>
            Record my video
          </button>
        </div>
      </div>
    </div>
  );
}
