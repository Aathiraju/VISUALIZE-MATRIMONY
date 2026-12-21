"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { markLikedYouSeen } from "@/lib/liked-you-seen";

import { t } from "@/lib/t";

import {
  clearJustLiked,
  markJustLiked,
  peekJustLiked,
  toggleLike,
  useLikedIds,
} from "../liked-store";
import { NavIcon } from "../nav-icons";
import { ProfileCard, type Profile } from "../profile-card";
import { useProfilesForViewer } from "../match-audience";
import { useToast } from "../toast";
import { SyncVideo } from "./sync-video";
import { type MergeTarget, MergeFlow } from "../merge-flow";
import { groupMatchJobs, loadMatchJobs, type MatchJob, type MatchPerson } from "@/lib/together";
import { type FilmFormat } from "@/lib/video-job";
import { PENDING_MS, readReelRequests, reelState, saveReelRequest, type ReelRequests } from "@/lib/reel-requests";
import { JobCard } from "./job-card";
import { ReelRequestSheet } from "./reel-request-sheet";

// Sync videos by card position; the 4th card starts again from the 1st.
const SYNC_VIDEOS = ["/videos/sync/female_video1.mp4", "/videos/sync/female_video2.mp4", "/videos/sync/female_video3.mp4"];

// Liked page: two chips, "Liked by me" and "Liked you", each showing the
// same full-screen cards as the Matches feed.
//  - Liked by me: profiles the user liked (newest first). Tapping the heart
//    unlikes and removes the card.
//  - Liked you: profiles that liked the user. Tapping the heart likes them
//    back ("It's a match!"), which also adds them to Liked by me.

type Tab = "mine" | "you";

export function LikedList({
  profiles,
  likedYouIds,
}: {
  profiles: Profile[];
  likedYouIds: readonly string[];
}) {
  const liked = useLikedIds();
  const toast = useToast();
  const feedRef = useRef<HTMLDivElement>(null);
  // null until chosen on mount (likes live in the browser, so the server
  // cannot know which tab has profiles).
  const [tab, setTab] = useState<Tab | null>(null);

  // Which tab to open: the one in the URL (?tab=you / ?tab=mine, for shared
  // links and Back), otherwise always Liked by me, the user's own likes (its
  // empty state when they have liked no one). Opening on Liked you instead
  // showed another person's full card first, which read as a profile page.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("tab");
    setTab(asked === "you" ? "you" : "mine");
  }, []);

  // The profile just liked on Matches (if any): highlighted once on arrival.
  // Read, then clear on a timer the cleanup cancels: safe when React runs
  // this effect twice in development.
  const [justLiked, setJustLiked] = useState<string | null>(null);
  // Sync video playing full screen (1st profile -> video 1, 2nd -> 2, 3rd -> 3)
  const [syncVideo, setSyncVideo] = useState<string | null>(null);
  // Merge: my video + this match's, in 2D or 3D (MergeFlow asks which)
  const [merge, setMerge] = useState<MergeTarget | null>(null);
  const closeMerge = useCallback(() => setMerge(null), []);
  const closeSync = useCallback(() => setSyncVideo(null), []);
  // Make a reel: first a request sheet; once sent the card's button turns
  // into "Watch reel", which plays the reel (video 1, 2, 3, then 1 again).
  // In between it shows "Pending" for a few seconds (PENDING_MS).
  const [reelRequests, setReelRequests] = useState<ReelRequests>({});
  const [reelAsk, setReelAsk] = useState<{ jobId: string; name: string } | null>(null);
  const closeReelAsk = useCallback(() => setReelAsk(null), []);
  const [now, setNow] = useState(0);
  useEffect(() => {
    setReelRequests(readReelRequests());
    setNow(Date.now());
  }, []);
  // wake up when the next pending request turns ready
  useEffect(() => {
    const t0 = Date.now();
    const waits = Object.values(reelRequests)
      .map((sentAt) => sentAt + PENDING_MS - t0)
      .filter((ms) => ms > 0);
    if (!waits.length) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(...waits) + 50);
    return () => clearTimeout(timer);
  }, [reelRequests, now]);
  // "Liked you": the other gender's finished films from GET /api/jobs
  // (status=succeeded, gender=login gender, limit=50). null = loading.
  const [jobs, setJobs] = useState<MatchJob[] | null>(null);
  // one card per person: their 2D and 3D films together
  const people = useMemo(() => (jobs ? groupMatchJobs(jobs) : null), [jobs]);
  useEffect(() => {
    loadMatchJobs()
      .then(setJobs)
      .catch((e) => {
        console.warn("[jodii] /api/jobs list failed", e);
        setJobs([]);
      });
  }, []);
  // Looking at the Liked you tab clears the red count on the Liked nav tab.
  useEffect(() => {
    if (tab === "you" && jobs?.length) markLikedYouSeen(jobs.map((j) => j.job_id));
  }, [tab, jobs]);
  // Merge on a film card: that person's 2D / 3D videos, starting on the one on screen
  const mergeWith = (person: MatchPerson, i: number, format?: FilmFormat, name = person.name) =>
    setMerge({ name, videos: person.videos, initial: format, sampleSrc: SYNC_VIDEOS[i % SYNC_VIDEOS.length] });
  useEffect(() => {
    setJustLiked(peekJustLiked());
    const clear = setTimeout(clearJustLiked, 0);
    return () => clearTimeout(clear);
  }, []);

  const byId = new Map(profiles.map((p) => [p.id, p]));
  const pick = (ids: readonly string[]) =>
    ids.map((id) => byId.get(id)).filter((p): p is Profile => !!p);
  const mine = pick([...liked].reverse());
  const you = pick(likedYouIds);
  const items = tab === "you" ? you : tab === "mine" ? mine : [];

  const choose = (next: Tab) => {
    if (next === tab) return;
    setTab(next);
    const url = new URL(window.location.href);
    // Keep the user's pick in the URL so a reload stays on it.
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
    feedRef.current?.scrollTo({ top: 0, behavior: "instant" });
  };

  const onToggleLike = (p: Profile) => {
    const nowLiked = toggleLike(p.id);
    if (!nowLiked) {
      toast.show(t("matches.toast.unliked", { name: p.name }));
    } else if (likedYouIds.includes(p.id)) {
      markJustLiked(p.id);
      toast.show(t("matches.toast.match", { name: p.name }));
    } else {
      markJustLiked(p.id);
      toast.show(t("matches.toast.liked", { name: p.name }));
    }
  };

  return (
    <div className="liked-screen">
      <header className="liked-head">
        <span className="liked-hero-blob is-a" aria-hidden="true" />
        <span className="liked-hero-blob is-b" aria-hidden="true" />
        <h1 className="liked-head-title">{t("matches.nav.liked")}</h1>
        <div className="liked-chips" role="tablist" aria-label={t("matches.nav.liked")}>
          {(
            [
              ["mine", t("matches.liked.tabMine"), mine.length],
              ["you", t("matches.liked.tabYou"), people?.length ?? 0],
            ] as const
          ).map(([key, text, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`liked-chip${tab === key ? " is-on" : ""}`}
              onClick={() => choose(key)}
            >
              {text}
              {/* No bubble for an empty tab. */}
              {count > 0 && <span className="liked-chip-count">{count}</span>}
            </button>
          ))}
        </div>
      </header>

      <div className="reels-feed liked-feed" ref={feedRef} role="tabpanel">
        {tab === "you" ? (
          people === null ? (
            <div className="liked-empty" role="status">
              <span className="sync-loader-rings" aria-hidden="true">
                <span />
                <span />
                <span className="sync-loader-heart">♥</span>
              </span>
              <p className="liked-empty-text">Loading videos…</p>
            </div>
          ) : people.length === 0 ? (
            <div className="liked-empty">
              <span className="liked-empty-icon" aria-hidden="true">
                <NavIcon name="liked" size={40} />
              </span>
              <p className="liked-empty-title">{t("matches.liked.emptyYouTitle")}</p>
              <p className="liked-empty-text">{t("matches.liked.emptyYouText")}</p>
              <a className="btn-primary liked-empty-cta" href="/matches">
                {t("matches.liked.browse")}
              </a>
            </div>
          ) : (
            people.map((person, i) => (
              <div className="reel-slide" key={`you-${person.key}`}>
                <JobCard
                  person={person}
                  paused={!!(merge || syncVideo || reelAsk)}
                  reel={reelState(reelRequests, person.key, now)}
                  onSync={(_job, format) => mergeWith(person, i, format)}
                  onReel={() => {
                    const name = person.name || "your match";
                    const st = reelState(reelRequests, person.key, Date.now());
                    if (st === "ready") setSyncVideo(SYNC_VIDEOS[i % SYNC_VIDEOS.length]);
                    else if (st === "pending") toast.show(`Waiting for ${name} to accept… ⏳`);
                    else setReelAsk({ jobId: person.key, name });
                  }}
                />
              </div>
            ))
          )
        ) : tab === null ? null : items.length === 0 ? (
          <div className="liked-empty">
            <span className="liked-empty-icon" aria-hidden="true">
              <NavIcon name="liked" size={40} />
            </span>
            <p className="liked-empty-title">
              {t(tab === "mine" ? "matches.liked.emptyTitle" : "matches.liked.emptyYouTitle")}
            </p>
            <p className="liked-empty-text">
              {t(tab === "mine" ? "matches.liked.emptyText" : "matches.liked.emptyYouText")}
            </p>
            <a className="btn-primary liked-empty-cta" href="/matches">
              {t("matches.liked.browse")}
            </a>
          </div>
        ) : (
          items.map((p, i) => {
            const isNew = tab === "mine" && p.id === justLiked;
            return (
              <div className={`reel-slide${isNew ? " is-new" : ""}`} key={`${tab}-${p.id}`}>
                {isNew && (
                  <span className="liked-new-pill">
                    <NavIcon name="liked" filled size={12} />
                    {t("matches.liked.justLiked")}
                  </span>
                )}
                <ProfileCard
                  profile={p}
                  showSync
                  onSync={() => {
                    // a sample profile has no video: the i-th stored video stands in; none -> the sample video
                    const person = people?.length ? people[i % people.length] : null;
                    if (person) mergeWith(person, i, undefined, p.name);
                    else setSyncVideo(SYNC_VIDEOS[i % SYNC_VIDEOS.length]);
                  }}
                  liked={liked.includes(p.id)}
                  onToggleLike={() => onToggleLike(p)}
                />
              </div>
            );
          })
        )}
      </div>
      {toast.node}
      {syncVideo && <SyncVideo src={syncVideo} onClose={closeSync} />}
      {reelAsk && (
        <ReelRequestSheet
          name={reelAsk.name}
          onClose={closeReelAsk}
          onSend={() => {
            setReelRequests(saveReelRequest(reelAsk.jobId));
            setNow(Date.now());
            toast.show(`Reel request sent to ${reelAsk.name} 💌`);
            setReelAsk(null);
          }}
        />
      )}
      {merge && <MergeFlow {...merge} onClose={closeMerge} />}
    </div>
  );
}

/** The Liked page with the list for this user: female users see the male profiles. */
export function LikedListForViewer({
  forMaleViewer,
  forFemaleViewer,
  likedYouIds,
  likedYouIdsFemaleViewer = likedYouIds,
}: {
  forMaleViewer: Profile[];
  forFemaleViewer: Profile[];
  likedYouIds: readonly string[];
  likedYouIdsFemaleViewer?: readonly string[];
}) {
  const profiles = useProfilesForViewer(forMaleViewer, forFemaleViewer);
  const liked = useProfilesForViewer(likedYouIds, likedYouIdsFemaleViewer);
  return profiles && liked ? <LikedList profiles={profiles} likedYouIds={liked} /> : null;
}
