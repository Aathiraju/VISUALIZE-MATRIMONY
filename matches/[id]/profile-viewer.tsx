"use client";

import { useProfilesForViewer } from "../match-audience";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";

import { useRouter } from "next/navigation";

import { t } from "@/lib/t";

import { DetailSection, type DetailSectionData } from "./detail-sections";
import { LocationReportSection } from "./location-report";
import { ALL_PROFILES } from "../profiles";
import { markJustLiked, toggleLike, useLikedIds } from "../liked-store";
import { useToast } from "../toast";

import { demoVideoType, type VideoType } from "../video-type";

export type { VideoType };

export type DemoProfile = { id: string; name: string; video: string; poster: string };

type Props = {
  profiles: DemoProfile[];
  initialId: string;
  jodiId: string;
  whatsappHref: string;
  photos: string[];
  /** Real metadata when the backend provides it. */
  videoType?: VideoType;
  sections: DetailSectionData[];
};

/** Short Vision Jodii ID shown on a profile: "VJ" + the last 4 digits of its id. */
const visionId = (profileId: string) => `VJ${profileId.slice(-4)}`;

const PEEK = 128; // collapsed sheet height (px)
const TOP_GAP = 56; // video peeking above the expanded sheet (px)

function fmt(s: number) {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

const svg = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true } as const;
const PlayIcon = ({ s = 20 }: { s?: number }) => (
  <svg {...svg} width={s} height={s}><path d="M7 4.5v15l13-7.5-13-7.5Z" fill="#fff" /></svg>
);
const PauseIcon = ({ s = 20 }: { s?: number }) => (
  <svg {...svg} width={s} height={s}>
    <rect x="6" y="4.5" width="4" height="15" rx="1" fill="#fff" />
    <rect x="14" y="4.5" width="4" height="15" rx="1" fill="#fff" />
  </svg>
);
const VolIcon = ({ off }: { off: boolean }) => (
  <svg {...svg}>
    <path d="M3 9v6h4l5 4V5L7 9H3Z" fill="#fff" />
    {off ? (
      <path d="m15 9 6 6m0-6-6 6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    ) : (
      <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    )}
  </svg>
);
const FullIcon = ({ exit }: { exit: boolean }) => (
  <svg {...svg}>
    <path
      d={exit ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"}
      stroke="#fff"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const HeartIcon = ({ filled }: { filled: boolean }) => (
  <svg {...svg} width={24} height={24} className={filled ? "pv-pop" : undefined}>
    <path
      d="M12 20.500C12 20.500 3 15 3 8.800 3 6.100 5.100 4 7.700 4c1.600 0 3.200.9 4.300 2.400C13.100 4.900 14.700 4 16.300 4 18.900 4 21 6.100 21 8.800c0 6.200-9 11.700-9 11.700Z"
      fill={filled ? "var(--brand)" : "none"}
      stroke="var(--brand)"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);
const WhatsAppGlyph = () => (
  <svg {...svg} width={24} height={24}>
    <path
      d="M12 3.5a8.5 8.5 0 0 0-7.3 12.800L3.500 20.500l4.300-1.100A8.500 8.500 0 1 0 12 3.500Z"
      stroke="#fff"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M9.200 8.300c.3-.4.700-.3.900.1l.7 1.500c.1.300 0 .5-.2.700l-.4.500c.6 1.200 1.500 2.100 2.700 2.700l.5-.5c.2-.2.500-.3.700-.1l1.500.8c.4.200.4.600.1 1-.6.800-1.500 1-2.500.6-2.400-.9-4.100-2.600-4.900-5-.2-.8 0-1.500.9-2.300Z"
      fill="#fff"
    />
  </svg>
);

export function ProfileViewer({ profiles, initialId, jodiId, whatsappHref, photos: basePhotos, videoType, sections }: Props) {
  const router = useRouter();
  const [idx, setIdx] = useState(() => Math.max(profiles.findIndex((p) => p.id === initialId), 0));
  const cur = profiles[idx];
  const id = cur.id;
  const name = cur.name;
  const videoUrl = cur.video;
  const posterUrl = cur.poster;
  const photos = [cur.poster, ...basePhotos.filter((p) => p !== cur.poster)];
  const prevId = profiles[idx - 1]?.id;
  const nextId = profiles[idx + 1]?.id;
  const [infoOpen, setInfoOpen] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!infoOpen) return;
    const timer = setTimeout(() => setInfoOpen(false), 10000);
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".pv-tag-btn, .pv-info-pop")) setInfoOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [infoOpen]);
  const goPhoto = (i: number) => {
    const el = trackRef.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);
  // Same behaviour as the Jodii app: swap to the new profile immediately, then slide the
  // whole screen in from the edge (next: from the right, prev: from the left), 500ms,
  // cubic-bezier(0.5, 0, 0.25, 1).
  const slideRef = useRef<HTMLDivElement>(null);
  const outRef = useRef<HTMLDivElement>(null);
  const [outgoing, setOutgoing] = useState<{ poster: string; name: string; id: string } | null>(null);
  const pendingDir = useRef<"next" | "prev" | null>(null);
  const goProfile = (dir: "next" | "prev") => {
    const n = dir === "next" ? idx + 1 : idx - 1;
    if (!profiles[n] || pendingDir.current) return;
    pendingDir.current = dir;
    setOutgoing({ poster: cur.poster, name: cur.name, id: cur.id }); // old profile slides out while the new one slides in
    setIdx(n);
    window.history.replaceState(null, "", `/matches/${profiles[n].id}`);
  };
  useLayoutEffect(() => {
    const dir = pendingDir.current;
    const el = slideRef.current;
    if (!dir || !el) return;
    const w = rootRef.current?.clientWidth ?? 400;
    el.style.transition = "none";
    el.style.transform = `translateX(${dir === "next" ? w : -w}px)`;
    void el.getBoundingClientRect();
    const ease = "transform 500ms cubic-bezier(0.5, 0, 0.25, 1)";
    const out = outRef.current;
    if (out) {
      out.style.transition = "none";
      out.style.transform = "translateX(0)";
    }
    void el.getBoundingClientRect();
    el.style.transition = ease;
    el.style.transform = "translateX(0)";
    if (out) {
      out.style.transition = ease;
      out.style.transform = `translateX(${dir === "next" ? -w : w}px)`;
    }
    const done = setTimeout(() => {
      pendingDir.current = null;
      setOutgoing(null);
      el.style.transition = "";
      el.style.transform = ""; // a lingering transform would break the full-screen fallback
    }, 520);
    return () => clearTimeout(done);
  }, [idx]);
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    setInfoOpen(false);
    setExpanded(false);
    setTime(0);
    setDuration(0);
    setPlaying(false);
    const v = videoRef.current;
    if (v) {
      v.load();
      v.play().catch(() => {});
    }
  }, [idx]);
  const type = videoType ?? demoVideoType(id);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const resumeRef = useRef(false); // was playing before we auto-paused

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fs, setFs] = useState(false);
  const [showCtl, setShowCtl] = useState(true);
  const hideT = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Likes are shared with the Matches feed and the Liked page.
  const likedIds = useLikedIds();
  const liked = likedIds.includes(id);
  const toast = useToast();
  const advanceT = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (advanceT.current) clearTimeout(advanceT.current);
  }, []);
  // Like: toast, then (like the feed) move on to the next profile after a
  // moment so the user sees the heart fill first. Unlike: toast only.
  const onLike = () => {
    if (advanceT.current) clearTimeout(advanceT.current);
    const nowLiked = toggleLike(id);
    if (nowLiked) {
      markJustLiked(id);
      toast.show(t("matches.toast.liked", { name }), { label: t("matches.toast.view"), href: "/matches/liked" });
      if (nextId) advanceT.current = setTimeout(() => goProfile("next"), 1000);
    } else {
      toast.show(t("matches.toast.unliked", { name }));
    }
  };
  const [galleryAt, setGalleryAt] = useState<number | null>(null);

  const [expanded, setExpanded] = useState(false);
  const [sheetH, setSheetH] = useState(600);
  const [drag, setDrag] = useState<number | null>(null); // live translateY while dragging
  const dragRef = useRef<{ y0: number; base: number; moved: boolean; t0: number } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const collapsedY = Math.max(sheetH - PEEK, 0);
  const y = drag ?? (expanded ? 0 : collapsedY);

  // Measure before first paint and keep the transition off until then, so the sheet
  // starts in its collapsed spot instead of sliding up and back down.
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const measure = () => {
      const h = rootRef.current?.clientHeight ?? window.innerHeight;
      setSheetH(Math.max(h - TOP_GAP, PEEK + 120));
    };
    measure();
    const raf = requestAnimationFrame(() => setReady(true));
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, []);

  /* ---- video ---- */
  const play = useCallback(() => videoRef.current?.play().catch(() => {}), []);
  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) play();
    else v.pause();
    pokeControls();
  };
  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    pokeControls();
  };
  const seek = (value: number) => {
    const v = videoRef.current;
    if (v) v.currentTime = value;
    setTime(value);
  };

  function pokeControls() {
    setShowCtl(true);
    if (hideT.current) clearTimeout(hideT.current);
    hideT.current = setTimeout(() => setShowCtl(false), 3000);
  }

  useEffect(() => {
    play(); // muted autoplay
    return () => {
      if (hideT.current) clearTimeout(hideT.current);
    };
  }, [play]);

  // Pause while details or photos are open; resume afterwards.
  const covered = expanded || galleryAt !== null;
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (covered) {
      if (!v.paused) {
        resumeRef.current = true;
        v.pause();
      }
    } else if (resumeRef.current) {
      resumeRef.current = false;
      play();
    }
  }, [covered, play]);

  /* ---- fullscreen (native when available, CSS fallback for iOS) ---- */
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setFs((f) => (stageRef.current?.dataset.fake ? f : false));
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFs = async () => {
    const el = stageRef.current;
    if (!el) return;
    if (fs) {
      delete el.dataset.fake;
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      setFs(false);
    } else {
      if (el.requestFullscreen) {
        await el.requestFullscreen().catch(() => {
          el.dataset.fake = "1";
        });
      } else {
        el.dataset.fake = "1";
      }
      setFs(true);
    }
    pokeControls();
  };

  /* ---- bottom sheet drag ---- */
  const onDragStart = (e: RPointerEvent<HTMLDivElement>) => {
    dragRef.current = { y0: e.clientY, base: y, moved: false, t0: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onDragMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dy = e.clientY - d.y0;
    if (Math.abs(dy) > 4) d.moved = true;
    if (d.moved) setDrag(Math.min(Math.max(d.base + dy, 0), collapsedY));
  };
  const onDragEnd = (e: RPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    if (!d.moved) {
      setExpanded((x) => !x); // tap toggles
    } else {
      const dy = e.clientY - d.y0;
      const v = dy / Math.max(e.timeStamp - d.t0, 1); // px/ms
      // a quick flick decides by direction; a slow drag only needs a clear 60–80px pull,
      // so the sheet never needs to be hauled past half the screen to open or close
      setExpanded(Math.abs(v) > 0.3 ? v < 0 : expanded ? dy < 80 : dy < -60);
    }
    setDrag(null);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  };

  // Swipe down on the scrolled-to-top content also pulls the sheet down.
  // "Really at the top": at scrollTop 0 AND the list has stopped moving for a moment, so a
  // fast flick that lands on the top (momentum) can never count as the closing swipe.
  const lastScrollAt = useRef(0);
  const scrolledInGesture = useRef(false); // list moved during the current swipe -> that swipe may never close the sheet
  const atRestTop = () => (bodyRef.current?.scrollTop ?? 0) <= 1 && Date.now() - lastScrollAt.current > 400;
  const bodyTouch = useRef<{ y0: number; t0: number; active: boolean; top: boolean } | null>(null);
  const onBodyTouchStart = (e: React.TouchEvent) => {
    scrolledInGesture.current = false;
    bodyTouch.current = { y0: e.touches[0].clientY, t0: e.timeStamp, active: false, top: atRestTop() };
  };
  const onBodyTouchMove = (e: React.TouchEvent) => {
    const b = bodyTouch.current;
    if (!b) return;
    const dy = e.touches[0].clientY - b.y0;
    // collapsed: the content can't scroll yet, so a swipe up opens the sheet
    if (!expanded) {
      if (dy < -12) {
        bodyTouch.current = null;
        setExpanded(true);
      }
      return;
    }
    if (!b.active && b.top && !scrolledInGesture.current && dy > 8 && (bodyRef.current?.scrollTop ?? 0) <= 0) {
      b.active = true;
      b.y0 = e.touches[0].clientY;
      return;
    }
    if (b.active) setDrag(Math.min(Math.max(e.touches[0].clientY - b.y0, 0), collapsedY));
  };
  const onBodyTouchEnd = (e: React.TouchEvent) => {
    const b = bodyTouch.current;
    bodyTouch.current = null;
    if (!b?.active) return;
    const dy = e.changedTouches[0].clientY - b.y0;
    const v = dy / Math.max(e.timeStamp - b.t0, 1);
    if (dy > 80 || v > 0.5) setExpanded(false);
    setDrag(null);
  };

  // Mouse drag + trackpad/wheel (touch is handled above).
  const mouseDrag = useRef<{ y0: number; t0: number; active: boolean; top: boolean } | null>(null);
  const onBodyPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    scrolledInGesture.current = false;
    mouseDrag.current = { y0: e.clientY, t0: e.timeStamp, active: false, top: atRestTop() };
  };
  const onBodyPointerMove = (e: RPointerEvent<HTMLDivElement>) => {
    const m = mouseDrag.current;
    if (!m) return;
    const dy = e.clientY - m.y0;
    // collapsed: dragging the content up opens the sheet
    if (!expanded) {
      if (e.buttons === 1 && dy < -12) {
        mouseDrag.current = null;
        setExpanded(true);
      }
      return;
    }
    if (!m.active && m.top && !scrolledInGesture.current && dy > 8 && (bodyRef.current?.scrollTop ?? 0) <= 0) {
      m.active = true;
      m.y0 = e.clientY;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (m.active) setDrag(Math.min(Math.max(e.clientY - m.y0, 0), collapsedY));
  };
  const onBodyPointerUp = (e: RPointerEvent<HTMLDivElement>) => {
    const m = mouseDrag.current;
    mouseDrag.current = null;
    if (!m?.active) return;
    const dy = e.clientY - m.y0;
    if (dy > 90 || dy / Math.max(e.timeStamp - m.t0, 1) > 0.5) setExpanded(false);
    setDrag(null);
  };
  // A scroll that reaches the top only stops there; a new gesture (after a pause) at the top closes.
  const wheelRef = useRef({ last: 0, top: false });
  const onBodyWheel = (e: React.WheelEvent) => {
    const w = wheelRef.current;
    // collapsed: scrolling down opens the sheet (its content can't scroll until then)
    if (!expanded) {
      if (e.deltaY > 8) {
        w.last = e.timeStamp;
        setExpanded(true);
      }
      return;
    }
    const atTop = (bodyRef.current?.scrollTop ?? 0) <= 1;
    if (e.timeStamp - w.last > 250) {
      w.top = atRestTop();
      scrolledInGesture.current = false;
    }
    w.last = e.timeStamp;
    if (expanded && w.top && atTop && !scrolledInGesture.current && e.deltaY < -30) setExpanded(false);
  };

  // Once the sheet is being pulled down, stop the browser's own scroll so the two never fight.
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const block = (e: TouchEvent) => {
      const b = bodyTouch.current;
      if (!b || !e.cancelable) return;
      // Claim the gesture on its very first downward move at the top: if the browser starts
      // its own (overscroll) pan first, it cancels the touch and the sheet can't be pulled down.
      const pullingDown =
        b.top && !scrolledInGesture.current && el.scrollTop <= 0 && e.touches[0].clientY - b.y0 > 0;
      if (b.active || pullingDown) e.preventDefault();
    };
    el.addEventListener("touchmove", block, { passive: false });
    return () => el.removeEventListener("touchmove", block);
  }, []);

  useEffect(() => {
    if (!expanded && bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [expanded]);

  const label = type === "ai" ? t("profile.video.ai") : t("profile.video.self");
  const aiProfile = type === "ai";

  const photosBtn = (
    <button
      type="button"
      className={`pv-photos${aiProfile ? " is-prominent" : ""}`}
      onClick={() => setGalleryAt(0)}
      aria-label={t("profile.photos.open", { count: photos.length })}
    >
      {photos.slice(0, 3).map((src, i) => (
        <img key={src} src={src} alt="" style={{ zIndex: i, transform: `translate(${i * 6}px, 0) rotate(${(i - 1) * 8}deg)` }} />
      ))}
    </button>
  );

  return (
    <div className="pv-root" ref={rootRef}>
      {outgoing && (
        <div className="pv-slide pv-out" ref={outRef} aria-hidden="true">
          <img className="pv-peek" src={outgoing.poster} alt="" />
          <div className="pv-sheet" style={{ height: PEEK, transform: "none" }}>
            <div className="pv-sheet-head">
              <span className="pv-handle" />
              <div className="pv-id">
                <p className="pv-name">{outgoing.name}</p>
                <p className="pv-jodiid">Vision Jodii ID: <b>{visionId(outgoing.id)}</b></p>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="pv-slide" ref={slideRef}>
      {/* Video stage */}
      <div
        ref={stageRef}
        className={`pv-stage${fs ? " is-fs" : ""}${showCtl || !playing ? " show-ctl" : ""}`}
        onPointerMove={fs ? pokeControls : undefined}
        onPointerDown={(e) => {
          swipeRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerCancel={() => {
          swipeRef.current = null;
        }}
        onPointerUp={(e) => {
          const s0 = swipeRef.current;
          swipeRef.current = null;
          if (!s0 || fs || expanded) return;
          const dx = e.clientX - s0.x;
          const dy = e.clientY - s0.y;
          if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            swipedRef.current = true;
            if (dx < 0) goProfile("next");
            else goProfile("prev");
          }
        }}
      >
        <video
          ref={videoRef}
          className="pv-video"
          src={videoUrl}
          poster={posterUrl}
          muted={muted}
          loop
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          aria-label={`Introduction video of ${name}`}
          onClick={() => {
            if (swipedRef.current) {
              swipedRef.current = false;
              return;
            }
            if (fs) (showCtl ? togglePlay() : pokeControls());
            else togglePlay();
          }}
          onPlay={(e) => {
            if (covered) {
              e.currentTarget.pause();
              return;
            }
            setPlaying(true);
            pokeControls();
          }}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        />

        {!playing && !covered && (
          <button type="button" className="pv-center-play" onClick={togglePlay} aria-label={t("matches.card.playVideo")}>
            <PlayIcon s={26} />
          </button>
        )}

        {!fs && !expanded && (
          <div className="pv-topbar">
            <button type="button" className="pv-back" onClick={() => {
                sessionStorage.setItem("matches-focus", id);
                router.push("/matches");
              }} aria-label={t("profile.header.back")}>
              <svg {...svg}><path d="M19 12H5m6-6-6 6 6 6" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <button
              type="button"
              className="pv-tag pv-tag-btn"
              onClick={() => setInfoOpen((o) => !o)}
              aria-expanded={infoOpen}
              aria-label={t(aiProfile ? "profile.video.aiInfoLabel" : "profile.video.selfInfoLabel")}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" stroke="#fff" strokeWidth="1.8" />
                <circle cx="12" cy="7.8" r="1.2" fill="#fff" />
                <path d="M12 11v6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              {label}
            </button>
            {infoOpen && (
              <div className="pv-info-pop" role="status">
                {t(aiProfile ? "profile.video.aiInfo" : "profile.video.selfInfo")}
              </div>
            )}
          </div>
        )}

        {!fs && !expanded && prevId && (
          <button type="button" className="pv-nav is-left" onClick={() => goProfile("prev")} aria-label="Previous profile">
            <svg {...svg}><path d="m15 5-7 7 7 7" stroke="#fff" strokeOpacity="0.8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
        {!fs && !expanded && nextId && (
          <button type="button" className="pv-nav is-right" onClick={() => goProfile("next")} aria-label="Next profile">
            <svg {...svg}><path d="m9 5 7 7-7 7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}

        <div className="pv-controls" style={{ bottom: fs ? undefined : PEEK + 48 }}>
          <button type="button" className="pv-ctl" onClick={togglePlay} aria-label={playing ? t("matches.card.pauseVideo") : t("matches.card.playVideo")}>
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
          <span className="pv-time">
            {fmt(time)} / {fmt(duration)}
          </span>
          <input
            className="pv-progress"
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={time}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label={t("profile.video.seek")}
            style={{ ["--p" as string]: `${duration ? (time / duration) * 100 : 0}%` }}
          />
          <button type="button" className="pv-ctl" onClick={toggleMute} aria-label={muted ? t("matches.card.unmuteVideo") : t("matches.card.muteVideo")}>
            <VolIcon off={muted} />
          </button>
          <button type="button" className="pv-ctl" onClick={toggleFs} aria-label={fs ? t("profile.video.exitFullscreen") : t("profile.video.fullscreen")}>
            <FullIcon exit={fs} />
          </button>
        </div>
      </div>

      {expanded && <div className="pv-dismiss" onClick={() => setExpanded(false)} aria-hidden="true" />}
      {expanded && (
        <button type="button" className="pv-close" onClick={() => setExpanded(false)} aria-label={t("profile.link.hideDetails")}>
          <svg {...svg}><path d="m6 6 12 12M18 6 6 18" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      )}

      {/* Bottom sheet */}
      <section
        className={`pv-sheet${drag !== null || !ready ? " is-dragging" : ""}`}
        style={{ height: sheetH, transform: `translateY(${y}px)`, visibility: ready ? "visible" : "hidden" }}
        aria-label={name}
      >
        <div
          className="pv-sheet-head"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          onWheel={(e) => {
            // wheel / trackpad on the collapsed header opens the details; up closes them
            if (!expanded && e.deltaY > 8) setExpanded(true);
            else if (expanded && e.deltaY < -30 && (bodyRef.current?.scrollTop ?? 0) <= 1) setExpanded(false);
          }}
        >
          {!expanded && (
            <span className="pv-uparrow" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <path d="m6 15 6-6 6 6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          )}
          <span className="pv-handle" aria-hidden="true" />
          <div className="pv-id-row">
            <div className="pv-id">
              <h1 className="pv-name">{name}</h1>
              <p className="pv-jodiid">Vision Jodii ID: <b>{visionId(id)}</b></p>
            </div>
            <div className="pv-actions" onPointerDown={(e) => e.stopPropagation()}>
              {photosBtn}
              <button
                type="button"
                className={`pv-act pv-like${liked ? " is-on" : ""}`}
                onClick={onLike}
                aria-pressed={liked}
                aria-label={liked ? t("profile.like.liked") : t("matches.card.like")}
              >
                <HeartIcon filled={liked} />
              </button>
              <a className="pv-act pv-wa" href={whatsappHref} aria-label={`Message ${name} on WhatsApp`}>
                <WhatsAppGlyph />
              </a>
            </div>
          </div>
        </div>

        <div className="pv-sheet-body" ref={bodyRef} onPointerDown={onBodyPointerDown} onPointerMove={onBodyPointerMove} onPointerUp={onBodyPointerUp} onPointerCancel={onBodyPointerUp} onWheel={onBodyWheel} onScroll={() => {
            lastScrollAt.current = Date.now();
            scrolledInGesture.current = true;
          }} onTouchStart={onBodyTouchStart} onTouchMove={onBodyTouchMove} onTouchEnd={onBodyTouchEnd} onTouchCancel={onBodyTouchEnd} style={{ overflowY: expanded && drag === null ? "auto" : "hidden" }}>
          {sections.map((s) => (
            // keyed by profile too, so a sent request resets on the next profile
            <DetailSection key={`${id}-${s.title}`} title={s.title} items={s.items} onRequest={(m) => toast.show(m)} />
          ))}
          <LocationReportSection key={`lr-${id}`} profileId={id} name={name} city={ALL_PROFILES.find((x) => x.id === id)?.city} />
        </div>
      </section>

      {/* Photo gallery: centered card */}
      {galleryAt !== null && (
        <div className="pv-modal" onClick={() => setGalleryAt(null)}>
          <div
            className="pv-modal-card"
            role="dialog"
            aria-modal="true"
            aria-label={t("profile.photos.label", { count: photos.length })}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pv-modal-stage">
            <span className="pv-modal-count">
              {galleryAt + 1} / {photos.length}
            </span>
            <button type="button" className="pv-modal-close" onClick={() => setGalleryAt(null)} aria-label={t("profile.photos.close")}>
              <svg {...svg} width={18} height={18}><path d="m6 6 12 12M18 6 6 18" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
            <div
              className="pv-modal-track"
              ref={trackRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                setGalleryAt(Math.round(el.scrollLeft / el.clientWidth));
              }}
            >
              {photos.map((src, i) => (
                <div className="pv-modal-slide" key={src}>
                  <img src={src} alt={`Photo ${i + 1} of ${name}`} />
                </div>
              ))}
            </div>
            {galleryAt > 0 && (
              <button type="button" className="pv-arrow is-left" onClick={() => goPhoto(galleryAt - 1)} aria-label="Previous photo">
                <svg {...svg}><path d="m15 5-7 7 7 7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            )}
            {galleryAt < photos.length - 1 && (
              <button type="button" className="pv-arrow is-right" onClick={() => goPhoto(galleryAt + 1)} aria-label="Next photo">
                <svg {...svg}><path d="m9 5 7 7-7 7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            )}
            </div>
          </div>
        </div>
      )}
      </div>
      <div className="pv-toast">{toast.node}</div>
    </div>
  );
}

/** The viewer with the list for this user: female users swipe through the male profiles. */
export function ProfileViewerForViewer({
  forMaleViewer,
  forFemaleViewer,
  ...rest
}: Omit<Props, "profiles"> & { forMaleViewer: DemoProfile[]; forFemaleViewer: DemoProfile[] }) {
  const audience = useProfilesForViewer(forMaleViewer, forFemaleViewer);
  // Same order as the Matches feed (liked profiles go last), so the first card
  // there is the first here (no Previous) and the last has no Next. Taken once
  // when the list is known: a like inside the viewer must not reshuffle it.
  const liked = useLikedIds();
  const profiles = useMemo(() => {
    if (!audience) return null;
    const rest = audience.filter((p) => !liked.includes(p.id));
    const last = liked.map((id) => audience.find((p) => p.id === id)).filter((p): p is DemoProfile => !!p);
    return [...rest, ...last];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audience]);
  if (!audience || !profiles) return null;
  // the sample photo gallery is of a bride: grooms show only their own photo
  const photos = audience === forFemaleViewer ? [] : rest.photos;
  return <ProfileViewer profiles={profiles} {...rest} photos={photos} />;
}
