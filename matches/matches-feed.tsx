"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { useProfilesForViewer } from "./match-audience";

import { t } from "@/lib/t";
import { groupMatchJobs, loadMatchJobs, type MatchPerson } from "@/lib/together";
import { type FilmFormat } from "@/lib/video-job";

import { SyncVideo } from "./liked/sync-video";
import { JobCard } from "./liked/job-card";
import { type MergeTarget, MergeFlow } from "./merge-flow";

import { markJustLiked, toggleLike, useLikedIds } from "./liked-store";
import { type BannerId, MembershipBanner } from "./membership-banner";
import { ProfileCard, type Profile } from "./profile-card";
import { useToast } from "./toast";

// How long a just-liked card stays in place (like burst + toast) before it
// moves to the end of the feed and the next profile slides into view.
const MOVE_DELAY_MS = 1000;

// Membership banners: one in the 3rd slot, one in the last slot.
const BANNER_SLOT = 2; // 0-based: after the first two profiles

// No film of my own yet: Merge plays one of these sample merged videos.
const SAMPLE_MERGE_VIDEOS = ["/videos/sync/female_video1.mp4", "/videos/sync/female_video2.mp4", "/videos/sync/female_video3.mp4"];

type FeedItem =
  | { kind: "profile"; profile: Profile }
  | { kind: "video"; person: MatchPerson }
  | { kind: "banner"; id: BannerId };

/** The stored videos first (one card per person, 2D / 3D), then the sample profiles. */
function withBanners(people: MatchPerson[], profiles: Profile[]): FeedItem[] {
  const items: FeedItem[] = [
    ...people.map((person): FeedItem => ({ kind: "video", person })),
    ...profiles.map((profile): FeedItem => ({ kind: "profile", profile })),
  ];
  const cards = items.length;
  if (cards === 0) return items;
  items.splice(Math.min(BANNER_SLOT, items.length), 0, { kind: "banner", id: "banner-1" });
  // Last slot (skipped when it would sit right after the first banner).
  if (cards > BANNER_SLOT) items.push({ kind: "banner", id: "banner-2" });
  return items;
}

export function MatchesFeed({ profiles }: { profiles: Profile[] }) {
  const liked = useLikedIds();
  const toast = useToast();

  // Merge: the merged film of my video + this match's, in 2D or 3D (MergeFlow
  // asks which, and makes my video in that style first if I have none).
  const [merge, setMerge] = useState<MergeTarget | null>(null);
  const [sampleVideo, setSampleVideo] = useState<string | null>(null);
  const closeMerge = useCallback(() => setMerge(null), []);
  const closeSample = useCallback(() => setSampleVideo(null), []);
  // The stored videos (GET /api/jobs: the other gender's finished films), one card per person.
  const [people, setPeople] = useState<MatchPerson[]>([]);
  // The video cards arrive after the feed is on screen and go above the
  // profiles; scroll snapping would then keep the first profile in view and
  // land the user mid-feed. If they had not scrolled yet, start at the top.
  const resetToTop = useRef(false);
  useEffect(() => {
    loadMatchJobs()
      .then((jobs) => {
        resetToTop.current = (feedRef.current?.scrollTop ?? 0) < 8;
        setPeople(groupMatchJobs(jobs));
      })
      .catch((e) => console.warn("[jodii] /api/jobs list failed", e));
  }, []);
  useLayoutEffect(() => {
    if (!resetToTop.current) return;
    resetToTop.current = false;
    feedRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [people]);
  // Merge on a video card: that person's 2D / 3D videos, starting on the one on screen.
  const mergeVideo = (person: MatchPerson, format: FilmFormat, i: number) =>
    setMerge({ name: person.name, videos: person.videos, initial: format, sampleSrc: SAMPLE_MERGE_VIDEOS[i % SAMPLE_MERGE_VIDEOS.length] });
  // Merge on a sample profile: it has no video of its own, so the i-th stored video stands in
  // (as before); no stored videos at all -> a sample merged video.
  const mergeProfile = (profile: Profile) => {
    const i = Math.max(0, profiles.findIndex((p) => p.id === profile.id));
    const sampleSrc = SAMPLE_MERGE_VIDEOS[i % SAMPLE_MERGE_VIDEOS.length];
    const person = people.length ? people[i % people.length] : null;
    if (person) setMerge({ name: profile.name, videos: person.videos, sampleSrc });
    else setSampleVideo(sampleSrc);
  };

  // The liked ids the feed order is built from. Follows `liked`, but a like
  // the user just tapped is applied only after MOVE_DELAY_MS so the card does
  // not vanish the instant it is tapped. Likes loaded from storage on page
  // load, unlikes and likes from another tab apply at once.
  const [orderLiked, setOrderLiked] = useState<readonly string[]>(liked);
  const justLiked = useRef<string | null>(null);
  const moveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const keepScrollTop = useRef<number | null>(null);

  // When a liked card moves to the end, scroll snapping would follow it there.
  // Pin the feed to the same position instead, so the next profile slides
  // into the slot the liked one left.
  useLayoutEffect(() => {
    const top = keepScrollTop.current;
    keepScrollTop.current = null;
    if (top !== null) feedRef.current?.scrollTo({ top, behavior: "instant" });
  }, [orderLiked]);
  useEffect(() => {
    if (moveTimer.current) clearTimeout(moveTimer.current);
    const tapped = justLiked.current;
    justLiked.current = null;
    if (!tapped || !liked.includes(tapped) || orderLiked.includes(tapped)) {
      setOrderLiked(liked);
      return;
    }
    moveTimer.current = setTimeout(() => {
      // Keep the scroll position across the reorder (see useLayoutEffect).
      keepScrollTop.current = feedRef.current?.scrollTop ?? null;
      setOrderLiked(liked);
    }, MOVE_DELAY_MS);
    return () => {
      if (moveTimer.current) clearTimeout(moveTimer.current);
    };
    // orderLiked is read, not tracked: only a change in `liked` schedules work.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liked]);

  // Coming back from a full profile: land on the profile that was last viewed there
  // (it may be a different one than was opened, after swiping).
  useLayoutEffect(() => {
    const id = sessionStorage.getItem("matches-focus");
    if (!id) return;
    sessionStorage.removeItem("matches-focus");
    feedRef.current?.querySelector<HTMLElement>(`[data-profile-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "start", behavior: "instant" });
  }, []);

  // Hide the fixed count while a membership banner is the slide in view.
  const [labelView, setLabelView] = useState<"matches" | "ad" | "none">("matches");
  const activeSlide = useRef<Element | null>(null);

  // Not-yet-liked profiles keep their order; liked ones go last, in the order
  // they were liked.
  const ordered = useMemo(() => {
    const byId = new Map(profiles.map((p) => [p.id, p]));
    const rest = profiles.filter((p) => !orderLiked.includes(p.id));
    const last = orderLiked.map((id) => byId.get(id)).filter((p): p is Profile => !!p);
    return withBanners(people, [...rest, ...last]);
  }, [people, profiles, orderLiked]);

  useEffect(() => {
    const root = feedRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.intersectionRatio >= 0.98) {
            // Slide fully settled in view: show its label.
            activeSlide.current = e.target;
            setLabelView((e.target as HTMLElement).dataset.banner === "1" ? "ad" : "matches");
          } else if (e.target === activeSlide.current) {
            // Scrolling away: hide the label until the next slide settles.
            activeSlide.current = null;
            setLabelView("none");
          }
        }
      },
      { root, threshold: [0.98] },
    );
    root.querySelectorAll(".reel-slide").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ordered]);

  const onToggleLike = (profile: Profile) => {
    justLiked.current = profile.id;
    const nowLiked = toggleLike(profile.id);
    if (nowLiked) {
      markJustLiked(profile.id);
      toast.show(t("matches.toast.liked", { name: profile.name }), {
        label: t("matches.toast.view"),
        href: "/matches/liked",
      });
    } else {
      toast.show(t("matches.toast.unliked", { name: profile.name }));
    }
  };

  // Like on a video card: keyed by the person (their profile id)
  const onTogglePersonLike = (person: MatchPerson) => {
    const nowLiked = toggleLike(person.key);
    if (nowLiked) {
      markJustLiked(person.key);
      toast.show(t("matches.toast.liked", { name: person.name }), { label: t("matches.toast.view"), href: "/matches/liked" });
    } else {
      toast.show(t("matches.toast.unliked", { name: person.name }));
    }
  };

  const total = people.length + profiles.length;
  return (
    <>
      {/* Fixed: only the cards move when swiping, the count stays put. */}
      <p className={`matches-fixed-count${labelView === "ad" ? " is-ad" : ""}${labelView === "none" ? " is-hidden" : ""}`}>
        {labelView === "ad"
          ? t("matches.header.ad")
          : t(total === 1 ? "matches.header.titleOne" : "matches.header.title", { count: total })}
      </p>
      <div className="reels-feed" ref={feedRef}>
        {ordered.map((item) =>
          item.kind === "banner" ? (
            <div className="reel-slide" key={item.id} data-banner="1">
              <MembershipBanner id={item.id} />
            </div>
          ) : item.kind === "video" ? (
            <div className="reel-slide" key={`video-${item.person.key}`}>
              <JobCard
                person={item.person}
                paused={!!(merge || sampleVideo)}
                onSync={(_job, format) => mergeVideo(item.person, format, people.indexOf(item.person))}
                liked={liked.includes(item.person.key)}
                onToggleLike={() => onTogglePersonLike(item.person)}
                whatsappHref="https://wa.me/"
              />
            </div>
          ) : (
            <div className="reel-slide" key={item.profile.id} data-profile-id={item.profile.id}>
              <ProfileCard
                profile={item.profile}
                liked={liked.includes(item.profile.id)}
                onToggleLike={() => onToggleLike(item.profile)}
                onMerge={() => mergeProfile(item.profile)}
              />
            </div>
          ),
        )}
      </div>
      {toast.node}
      {merge && <MergeFlow {...merge} onClose={closeMerge} />}
      {sampleVideo && <SyncVideo src={sampleVideo} onClose={closeSample} />}
    </>
  );
}

/** The feed with the list for this user: female users see the male profiles. */
export function MatchesFeedForViewer({ forMaleViewer, forFemaleViewer }: { forMaleViewer: Profile[]; forFemaleViewer: Profile[] }) {
  const profiles = useProfilesForViewer(forMaleViewer, forFemaleViewer);
  return profiles ? <MatchesFeed profiles={profiles} /> : null;
}
