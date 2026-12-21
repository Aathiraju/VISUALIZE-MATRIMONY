"use client";

import Link from "next/link";
import { MergeIcon, RailHeart, RailWhatsApp } from "../profile-card";
import { useEffect, useRef, useState } from "react";

import { loadProfilesById, type MatchProfile } from "@/lib/match-profile";
import { type ReelState } from "@/lib/reel-requests";
import { t } from "@/lib/t";
import { type MatchJob, type MatchPerson } from "@/lib/together";
import { type FilmFormat, WATCH_BASE } from "@/lib/video-job";

function watchSrc(job: MatchJob) {
  const path = job.watch_url || `/watch/${job.job_id}`;
  return /^https?:/.test(path) ? path : `${WATCH_BASE}${path}`;
}

const LABEL: Record<FilmFormat, string> = { "2d": "2D", "3d": "3D" };

// One card per person from GET /api/jobs (Matches feed and Liked you): plays
// their film's watch_url. A person with only a 2D or only a 3D film shows that
// one (with its tag); a person with both gets a 2D | 3D switch (tap; the film
// is an iframe, so a swipe over it would not reach us). Only the film on
// screen is loaded (50 films at once would be far too heavy). Rail: View
// profile (their details), Make a reel (optional) and Merge (with the film shown).
export function JobCard({
  person,
  paused = false,
  reel,
  onSync,
  onReel,
  liked = false,
  onToggleLike,
  whatsappHref,
}: {
  person: MatchPerson;
  /** something is open on top (Merge film, reel, request sheet): stop the film */
  paused?: boolean;
  /** reel request: none -> "Make a reel", pending -> "Pending", ready -> "Watch reel"; none given = no reel button */
  reel?: ReelState;
  /** Merge with the film on screen (its job id and format). */
  onSync: (job: MatchJob, format: FilmFormat) => void;
  onReel?: () => void;
  /** Like (Matches feed): shown after Merge, as on the other match cards */
  liked?: boolean;
  onToggleLike?: () => void;
  /** WhatsApp (Matches feed): shown last */
  whatsappHref?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  const formats = person.formats;
  const [shown, setShown] = useState(0); // index into formats
  const format = formats[shown] ?? formats[0];
  const job = person.videos[format]!;
  const both = formats.length > 1;

  // the person's details for the bottom of the card (one intro film = one profile; a couple film has none)
  const [profile, setProfile] = useState<MatchProfile | null>(null);
  const profileId = person.key !== job.job_id ? person.key : null;
  useEffect(() => {
    if (!profileId) return;
    let stopped = false;
    loadProfilesById()
      .then((m) => !stopped && setProfile(m.get(profileId) ?? null))
      .catch(() => {});
    return () => {
      stopped = true;
    };
  }, [profileId]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const go = (i: number) => setShown(i);

  const name = profile?.name || person.name;
  const city = typeof profile?.details?.city === "string" ? profile.details.city : null;
  const facts = [profile?.age ? `${profile.age} years` : null, city].filter((x): x is string => !!x);
  const other = both ? formats[1 - shown] : null;
  return (
    <article className="match-card job-card" ref={ref}>
      <div className="match-card-photo job-card-stage">
        {/* The film is another site's page in an iframe (it cannot be paused from
            here), so it is unloaded while something is open on top. */}
        {onScreen && !paused ? (
          <iframe
            key={job.job_id}
            src={watchSrc(job)}
            title={`${name}'s ${LABEL[format]} video`}
            allow="autoplay; fullscreen"
            className="job-card-frame"
          />
        ) : (
          <div className="job-card-wait" aria-hidden="true" />
        )}
        <div className="match-card-rail">
          {!reel || !onReel ? null : reel === "pending" ? (
            <button type="button" className="match-card-rail-item is-labelled is-reel-pending" aria-label={`Reel request to ${name} is pending`} onClick={onReel}>
              {/* request sent, waiting: a ticking hourglass */}
              <span className="reel-pending-circle">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 3h12M6 21h12" />
                  <path d="M7 3c0 5 5 5 5 9s-5 4-5 9M17 3c0 5-5 5-5 9s5 4 5 9" />
                  <path className="reel-pending-sand" d="M9.5 18.5h5l-2.5-2.5z" fill="currentColor" />
                </svg>
              </span>
              <span className="match-card-rail-label">Pending…</span>
            </button>
          ) : reel === "ready" ? (
            <button type="button" className="match-card-rail-item is-labelled is-reel-ready" aria-label={`Watch your reel with ${name}`} onClick={onReel}>
              {/* request sent: a gold play button with a pulse and a tick */}
              <span className="reel-ready-circle">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
                </svg>
                <span className="reel-ready-tick" aria-hidden="true">✓</span>
              </span>
              <span className="match-card-rail-label">Watch reel</span>
            </button>
          ) : (
            <button type="button" className="match-card-rail-item is-labelled is-reel" aria-label="Make a reel" onClick={onReel}>
              {/* a clapperboard that keeps snapping "Action!", with sparkles */}
              <span className="match-card-rail-like-circle reel-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <g className="reel-board">
                    <rect x="3" y="10" width="18" height="11" rx="2" />
                    <path d="M10 13.5v4l3.5-2z" fill="currentColor" strokeWidth="1.5" />
                  </g>
                  <g className="reel-clap">
                    <path d="M3 10 19.5 5.6 20.6 9.6" />
                    <path d="M3 10l-.4-1.6L19 4" />
                    <path d="M7.5 8.8 9 5.4M12.5 7.5 14 4.1" />
                  </g>
                </svg>
                <span className="reel-spark is-a">✦</span>
                <span className="reel-spark is-b">✦</span>
              </span>
              <span className="match-card-rail-label">Make a reel</span>
            </button>
          )}
          <button type="button" className="match-card-rail-item is-merge" aria-label={`Merge with ${name}`} onClick={() => onSync(job, format)}>
            <span className="match-card-rail-merge-circle">
              <MergeIcon />
            </span>
            <span className="match-card-rail-merge-label">Merge</span>
          </button>
          {onToggleLike ? (
            <button
              type="button"
              className={`match-card-rail-item is-like${liked ? " is-liked" : ""}`}
              onClick={onToggleLike}
              aria-pressed={liked}
              aria-label={t(liked ? "matches.card.liked" : "matches.card.like")}
            >
              <span className="match-card-rail-like-circle">
                <RailHeart filled={liked} />
              </span>
            </button>
          ) : null}
          {whatsappHref ? (
            <a className="match-card-rail-item" href={whatsappHref} aria-label={`Message ${name} on WhatsApp`}>
              <span className="match-card-rail-wa-circle">
                <RailWhatsApp />
              </span>
            </a>
          ) : null}
        </div>
        {/* bottom: 2D / 3D, then name, age | city and View full profile, as on the other match cards */}
        <div className="match-card-overlay job-card-overlay">
          {/* which film is playing: a tag, or a 2D | 3D switch when this person has both */}
          <div className="job-card-formats">
            {both ? (
              <div className="job-card-switch" role="tablist" aria-label={`${name}'s video style`}>
                {formats.map((f, i) => (
                  <button
                    key={f}
                    type="button"
                    role="tab"
                    aria-selected={i === shown}
                    className={`job-card-switch-opt${i === shown ? " is-on" : ""}`}
                    onClick={() => go(i)}
                  >
                    {LABEL[f]}
                  </button>
                ))}
              </div>
            ) : (
              <span className={`job-card-tag is-${format}`}>{LABEL[format]} video</span>
            )}
            {other ? (
              <button type="button" className="job-card-hint" onClick={() => go(formats.indexOf(other))}>
                {LABEL[other]} also available · tap to watch
              </button>
            ) : null}
          </div>
          <div className="match-card-name-row">
            <span className="match-card-name">{name}</span>
          </div>
          {facts.length ? (
            <p className="match-card-subtext">
              {facts.map((f, i) => (
                <span key={f}>
                  {i > 0 ? <span className="sep"> | </span> : null}
                  {f}
                </span>
              ))}
            </p>
          ) : null}
          <Link className="match-card-view-link" href={`/matches/liked/${encodeURIComponent(job.job_id)}`} prefetch>
            {t("matches.card.viewFullProfile")}
            <svg className="match-card-view-arrow" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 3.5 10.5 8 6 12.5" />
            </svg>
          </Link>
        </div>
      </div>
    </article>
  );
}
