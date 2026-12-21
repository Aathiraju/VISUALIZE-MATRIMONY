"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type AnimationEvent } from "react";

import { t } from "@/lib/t";
import { PaidMemberBadge } from "./paid-member-card";
import { demoVideoType } from "./video-type";

export type Profile = {
  id: string;
  name: string;
  photoAlt: string;
  ageYears: number;
  heightRange: string;
  community: string;
  education: string;
  occupation: string;
  incomeRange: string;
  city: string;
  profileHref: string;
  callHref: string;
  whatsappHref: string;
  photoUrl: string;
  videoUrl?: string;
};

function PlayIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4 2.5v11l10-5.5-10-5.5Z" fill="#fff" />
    </svg>
  );
}

function PauseIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="3.5" y="2.5" width="3" height="11" rx="1" fill="#fff" />
      <rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="#fff" />
    </svg>
  );
}

function VolumeOnIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 6v4h3l4 3V3L5 6H2Z" fill="#fff" />
      <path
        d="M11 5.5a4 4 0 0 1 0 5"
        stroke="#fff"
        strokeWidth="1.3"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M13 3.5a7 7 0 0 1 0 9"
        stroke="#fff"
        strokeWidth="1.3"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function VolumeOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 6v4h3l4 3V3L5 6H2Z" fill="#fff" />
      <path d="M10.5 6.5 14 10M14 6.5l-3.5 3.5" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function WhatsAppIcon() {
  return (
    <div style={{ position: "relative", width: 24, height: 24 }}>
      <img
        src="/matches/icon-whatsapp-shape.svg"
        alt=""
        aria-hidden="true"
        style={{ position: "absolute", left: 0.42, top: 0.43, width: 23.164, height: 23.16 }}
      />
      <img
        src="/matches/icon-whatsapp-group1.svg"
        alt=""
        aria-hidden="true"
        style={{ position: "absolute", left: 0, top: 0, width: 24, height: 24 }}
      />
      <img
        src="/matches/icon-whatsapp-group2.svg"
        alt=""
        aria-hidden="true"
        style={{ position: "absolute", left: 5.98, top: 6.41, width: 12.128, height: 11.205 }}
      />
    </div>
  );
}

// Same glyphs as the full profile page, so the two screens match.
export function RailHeart({ filled }: { filled: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 20.500C12 20.500 3 15 3 8.800 3 6.100 5.100 4 7.700 4c1.600 0 3.200.9 4.300 2.400C13.100 4.900 14.700 4 16.300 4 18.900 4 21 6.100 21 8.800c0 6.200-9 11.700-9 11.700Z"
        fill={filled ? "var(--brand)" : "none"}
        stroke="var(--brand)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Merge: two goofy faces that keep bumping into each other, a heart pops out.
// The one icon for every merge / sync button (Matches, Liked, video jobs).
export function MergeIcon() {
  return (
    <svg className="merge-icon" viewBox="0 0 32 32" aria-hidden="true">
      <g className="merge-face merge-face-l">
        <circle cx="10" cy="17" r="7" fill="#ffd54a" stroke="#b5651d" strokeWidth="1.2" />
        <circle cx="8" cy="15.5" r="1.1" fill="#3a2a1a" />
        <circle cx="12" cy="15.5" r="1.1" fill="#3a2a1a" />
        <path d="M7.5 19c1.4 1.6 3.6 1.6 5 0" stroke="#3a2a1a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <circle cx="6.6" cy="18.4" r="1" fill="#ff8fa3" opacity="0.8" />
      </g>
      <g className="merge-face merge-face-r">
        <circle cx="22" cy="17" r="7" fill="#ffb3c7" stroke="#a3204a" strokeWidth="1.2" />
        <path d="M18.8 15.6l1.6-.8 1.6.8M22 15.6l1.6-.8 1.6.8" stroke="#3a2a1a" strokeWidth="1.1" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="22" cy="19.6" rx="1.4" ry="1.1" fill="#3a2a1a" />
        <circle cx="25.4" cy="18.4" r="1" fill="#ff5c8a" opacity="0.8" />
      </g>
      <path
        className="merge-heart"
        d="M16 10.5s-3.2-2-3.2-4.2c0-1 .8-1.8 1.7-1.8.6 0 1.1.3 1.5.8.4-.5.9-.8 1.5-.8.9 0 1.7.8 1.7 1.8 0 2.2-3.2 4.2-3.2 4.2Z"
        fill="#e8174f"
      />
    </svg>
  );
}

export function RailWhatsApp() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.800L3.500 20.500l4.300-1.100A8.500 8.500 0 1 0 12 3.500Z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
      <path
        d="M9.200 8.300c.3-.4.700-.3.900.1l.7 1.500c.1.300 0 .5-.2.700l-.4.500c.6 1.200 1.500 2.100 2.700 2.700l.5-.5c.2-.2.500-.3.700-.1l1.500.8c.4.200.4.600.1 1-.6.800-1.500 1-2.500.6-2.400-.9-4.100-2.600-4.900-5-.2-.8 0-1.500.9-2.300Z"
        fill="#fff"
      />
    </svg>
  );
}

type ProfileCardProps = {
  profile: Profile;
  /** Top-left label, e.g. "5 Matches". Omit to show none (Liked page). */
  topLabel?: string;
  /** Sync button under WhatsApp: on the Liked page only. */
  showSync?: boolean;
  onSync?: () => void;
  /** Merge button (Matches feed): plays the backend "together" film of me + this match. */
  onMerge?: () => void;
  liked: boolean;
  onToggleLike: () => void;
};

export function ProfileCard({ profile, topLabel, showSync = false, onSync, onMerge, liked, onToggleLike }: ProfileCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasStartedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  // Same "self-recorded / AI-generated video" tag as the full profile page.
  const aiVideo = demoVideoType(profile.id) === "ai";
  const [infoOpen, setInfoOpen] = useState(false);
  useEffect(() => {
    if (!infoOpen) return;
    const timer = setTimeout(() => setInfoOpen(false), 10000);
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".match-card-tag")) setInfoOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [infoOpen]);
  // Like burst animation: a key while it plays, null otherwise.
  const [burst, setBurst] = useState<number | null>(null);
  // The burst's children end their own animations too; only the wrapper's
  // (the longest) clears it.
  const endBurst = (e: AnimationEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) setBurst(null);
  };
  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play();
      hasStartedRef.current = true;
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !profile.videoUrl) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (hasStartedRef.current) {
            video.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        } else {
          video.pause();
          setIsPlaying(false);
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(video);

    return () => observer.disconnect();
  }, [profile.videoUrl]);

  return (
    <article className="match-card">
      <div
        className="match-card-photo"
        // Instagram-style: a tap anywhere on the card plays / pauses the video
        // (buttons, links and the video tag keep their own taps).
        onClick={(e) => {
          if (!profile.videoUrl) return;
          if ((e.target as Element).closest("button, a, .match-card-tag")) return;
          togglePlay();
        }}
      >
        {profile.videoUrl ? (
          <video
            ref={videoRef}
            src={profile.videoUrl}
            poster={profile.photoUrl}
            muted={isMuted}
            loop
            playsInline
            disablePictureInPicture
            disableRemotePlayback
            aria-label={profile.photoAlt}
          />
        ) : (
          <img src={profile.photoUrl} alt={profile.photoAlt} />
        )}
        <div className="match-card-photo-scrim" aria-hidden="true" />

        <div className="match-card-tag">
          <button
            type="button"
            className="pv-tag pv-tag-btn"
            onClick={() => setInfoOpen((o) => !o)}
            aria-expanded={infoOpen}
            aria-label={t(aiVideo ? "profile.video.aiInfoLabel" : "profile.video.selfInfoLabel")}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5" stroke="#fff" strokeWidth="1.8" />
              <circle cx="12" cy="7.8" r="1.2" fill="#fff" />
              <path d="M12 11v6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            {t(aiVideo ? "profile.video.ai" : "profile.video.self")}
          </button>
          {infoOpen && (
            <div className="pv-info-pop" role="status">
              {t(aiVideo ? "profile.video.aiInfo" : "profile.video.selfInfo")}
            </div>
          )}
        </div>

        {/* Match count on every Matches card; none on the Liked page. */}
        {topLabel && <p className="match-card-count">{topLabel}</p>}

        {profile.videoUrl && !isPlaying && (
          <div className="match-card-video-controls">
            <button
              type="button"
              className="match-card-video-btn"
              onClick={toggleMute}
              aria-label={isMuted ? t("matches.card.unmuteVideo") : t("matches.card.muteVideo")}
            >
              {isMuted ? <VolumeOffIcon /> : <VolumeOnIcon />}
            </button>
          </div>
        )}

        {profile.videoUrl && !isPlaying && (
          <button
            type="button"
            className="match-card-center-play"
            onClick={togglePlay}
            aria-label={isPlaying ? t("matches.card.pauseVideo") : t("matches.card.playVideo")}
          >
            {isPlaying ? <PauseIcon size={28} /> : <PlayIcon size={28} />}
          </button>
        )}

        {/* Like animation: a white heart pops in the middle, like Instagram.
            Started from the click (not from `liked`), so likes loaded from
            storage on page load never play it. */}
        {burst !== null && (
          <div className="like-burst" key={burst} aria-hidden="true" onAnimationEnd={endBurst}>
            <svg className="like-burst-heart" width="96" height="96" viewBox="0 0 24 24">
              <path d="M12 20.5C12 20.5 3 15 3 8.8 3 6.1 5.1 4 7.7 4c1.6 0 3.2.9 4.3 2.4C13.1 4.9 14.7 4 16.3 4 18.9 4 21 6.1 21 8.8c0 6.2-9 11.7-9 11.7Z" fill="#fff" />
            </svg>
          </div>
        )}

        <div className="match-card-rail">
          {onMerge && (
            <button type="button" className="match-card-rail-item is-merge" aria-label={t("matches.card.merge")} onClick={onMerge}>
              <span className="match-card-rail-merge-circle">
                <MergeIcon />
              </span>
              <span className="match-card-rail-merge-label">Merge</span>
            </button>
          )}
          {/* Sync (Liked page): the merge CTA, first like Merge on Matches; plays the sync video. */}
          {showSync && (
            <button type="button" className="match-card-rail-item is-merge" aria-label={t("matches.card.sync")} onClick={onSync}>
              <span className="match-card-rail-merge-circle">
                <MergeIcon />
              </span>
              <span className="match-card-rail-merge-label">{t("matches.card.sync")}</span>
            </button>
          )}
          <button
            type="button"
            className={`match-card-rail-item is-like${liked ? " is-liked" : ""}`}
            onClick={() => {
              if (!liked) setBurst(Date.now());
              onToggleLike();
            }}
            aria-pressed={liked}
            aria-label={t(liked ? "matches.card.liked" : "matches.card.like")}
          >
            {/* Not liked: frosted glass + outline icon. Liked: pink-to-brand
                gradient, filled icon and a soft glow ring. */}
            <span className="match-card-rail-like-circle">
              <RailHeart filled={liked} />
            </span>
          </button>
          <a
            className="match-card-rail-item"
            href={profile.whatsappHref}
            aria-label={`Message ${profile.name} on WhatsApp`}
          >
            <span className="match-card-rail-wa-circle">
              <RailWhatsApp />
            </span>
          </a>
        </div>

        <div className="match-card-overlay">
          <div className="match-card-name-row">
            <span className="match-card-name">{profile.name}</span>
            <PaidMemberBadge />
          </div>
          <p className="match-card-subtext">
            {profile.ageYears} years <span className="sep">|</span> {profile.city}
          </p>
          <Link className="match-card-view-link" href={profile.profileHref} prefetch>
            {t("matches.card.viewFullProfile")}
            <svg
              className="match-card-view-arrow"
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 3.5 10.5 8 6 12.5" />
            </svg>
          </Link>
        </div>
      </div>
    </article>
  );
}
