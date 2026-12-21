"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

import { t } from "@/lib/t";

// Full-screen membership promo in the Matches feed, the same size as a match
// card. The artwork (logo + video photos) is a crop of the design; the
// headline, features and button are real text so they fit any screen.
// The whole card links to the membership / payment page (/upgrade).
export type BannerId = "banner-1" | "banner-2";

type Feature = { icon: keyof typeof ICONS; key: string; withText: boolean };

const BANNERS: Record<BannerId, { hero: string; features: Feature[]; upgradePill: boolean }> = {
  "banner-1": {
    hero: "/matches/banners/membership-hero-1-nologo.webp",
    upgradePill: false, // one button is enough: the "Explore Membership" button below
    features: [
      { icon: "chat", key: "chat", withText: false },
      { icon: "sliders", key: "smarter", withText: false },
      { icon: "play", key: "video", withText: false },
      { icon: "star", key: "exclusive", withText: false },
    ],
  },
  "banner-2": {
    hero: "/matches/banners/membership-hero-2-nologo.webp",
    upgradePill: false,
    features: [
      { icon: "chat", key: "chat", withText: false },
      { icon: "sliders", key: "smarter", withText: false },
      { icon: "play", key: "video", withText: false },
    ],
  },
};

const line = (d: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);
const ICONS = {
  chat: line(<><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.4A8.4 8.4 0 1 1 21 11.5z" /><path d="M8.5 11.5h7" /></>),
  sliders: line(<><path d="M4 8h16M4 16h16" /><circle cx="9" cy="8" r="2.2" fill="#fff" /><circle cx="15" cy="16" r="2.2" fill="#fff" /></>),
  play: line(<path d="M7 4.5v15l12-7.5z" />),
  star: line(<><path d="M4 8.5 8 12l4-6.5 4 6.5 4-3.5-1.6 9H5.6z" /><path d="M6 20.5h12" /></>),
};

function Crown({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="promo-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#e3a21a" />
        </linearGradient>
      </defs>
      <path d="M3 8.5 7.5 12 12 5l4.5 7L21 8.5 19.2 18H4.8z" fill="url(#promo-gold)" />
      <rect x="4.8" y="18.6" width="14.4" height="2" rx="1" fill="url(#promo-gold)" />
    </svg>
  );
}

// Stagger for the entrance: each part rises in a little after the previous.
const delay = (i: number) => ({ "--d": `${i * 90}ms` }) as CSSProperties;

// Gold sparkles over the artwork: [left %, top %, size px, delay s].
const SPARKLES: [number, number, number, number][] = [
  [10, 12, 10, 0],
  [86, 9, 14, 0.8],
  [74, 30, 8, 1.6],
  [18, 36, 12, 2.3],
  [50, 5, 9, 1.2],
  [92, 40, 10, 2.9],
];

export function MembershipBanner({ id }: { id: BannerId }) {
  const b = BANNERS[id];
  const k = `matches.banner.${id === "banner-1" ? "one" : "two"}`;
  const ref = useRef<HTMLAnchorElement>(null);
  // In view: play the entrance (again each time it is scrolled to) and run the
  // looping effects; out of view they are paused.
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.55 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  let n = 0; // entrance order
  return (
    <Link ref={ref} className={`promo-card is-${id}${inView ? " is-in" : ""}`} href="/upgrade" prefetch aria-label={`${t(`${k}.title1`)} ${t(`${k}.title2`)} ${t(`${k}.script`)}. ${t("matches.banner.cta")}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className="promo-hero-wrap">
        <img className="promo-hero" src={b.hero} alt="" width={id === "banner-1" ? 1020 : 1086} height={id === "banner-1" ? 548 : 580} decoding="async" />
        {SPARKLES.map(([x, y, s, d], i) => (
          <span key={i} className="promo-sparkle" aria-hidden="true" style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, animationDelay: `${d}s` }} />
        ))}
      </div>

      <div className="promo-content">
        <h2 className="promo-title">
          <span className="promo-title-1 promo-in" style={delay(n++)}>{t(`${k}.title1`)}</span>
          <span className="promo-title-2 promo-in" style={delay(n++)}>
            {t(`${k}.title2`)} <span className="promo-script">{t(`${k}.script`)}</span>
          </span>
        </h2>
        <p className="promo-sub promo-in" style={delay(n++)}>{t(`${k}.sub`)}</p>

        {b.upgradePill && (
          <span className="promo-upgrade promo-in" style={delay(n++)}>
            <Crown size={26} />
            <span>
              <strong>{t("matches.banner.upgradeTitle")}</strong>
              <small>{t("matches.banner.upgradeText")}</small>
            </span>
          </span>
        )}

        <ul className={`promo-features is-${b.features.length}`}>
          {b.features.map((f) => (
            <li key={f.key} className="promo-in" style={delay(n++)}>
              <span className="promo-feature-icon">{ICONS[f.icon]}</span>
              <span className="promo-feature-title">{t(`matches.banner.feature.${f.key}.title`)}</span>
              {f.withText && <span className="promo-feature-text">{t(`matches.banner.feature.${f.key}.text`)}</span>}
            </li>
          ))}
        </ul>

        <span className="promo-cta promo-in" style={delay(n++)}>
          <Crown />
          {t(id === "banner-1" ? "matches.banner.ctaNow" : "matches.banner.cta")}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </div>
    </Link>
  );
}
