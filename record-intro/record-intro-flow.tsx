"use client";

import { usePathname, useRouter } from "next/navigation";
import { BrandWordmark } from "@/app/ui/brand-wordmark";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { INTRO_REOPEN_KEY } from "@/app/register/intro-choice-sheet";
import { EMPTY_PROFILE, type IntroProfile, isForSomeoneElse, readIntroProfile } from "@/lib/intro-profile";
import { buildIntroPrompts, type IntroLanguage } from "@/lib/intro-prompts";
import { type IntroVideoSubmission, introVideoFileName, submitIntroVideo } from "@/lib/intro-video-submit";

import { GuidedVideoRecorder } from "./guided-video-recorder";
import { CheckIcon } from "./icons";
import s from "./record-intro.module.css";
import type { RecordedTake } from "./use-video-recorder";
import { VideoIntroWelcome } from "./video-intro-welcome";
import { VideoPreview } from "./video-preview";

type Stage = "welcome" | "camera" | "preview" | "saved";
type Take = RecordedTake & { url: string };

const LANGS: IntroLanguage[] = ["en", "ta", "ta-en"];

/** Same-origin path only, so ?next= cannot send users to another site. */
function safeNext(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : null;
}

// /record-intro: welcome → camera (prep, countdown, guided recording) →
// preview → saved. Standalone: it reads registration answers when present
// and works with generic prompts when they are not.
//   ?lang=en|ta|ta-en   force the prompt language (testing / demos)
//   ?next=/path         where "Continue" goes after saving (default /jodi-ai,
//                       which then ends on /done with this video on top)
export function RecordIntroFlow() {
  const router = useRouter();
  const [profile, setProfile] = useState<IntroProfile>(EMPTY_PROFILE);
  const [lang, setLang] = useState<IntroLanguage>("en");
  const [nextHref, setNextHref] = useState("/jodi-ai");
  const pathname = usePathname();
  const stage: Stage = pathname.endsWith("/camera")
    ? "camera"
    : pathname.endsWith("/preview")
      ? "preview"
      : pathname.endsWith("/saved")
        ? "saved"
        : "welcome";
  const setStage = useCallback(
    (next: Stage) => router.push(next === "welcome" ? "/record-intro" : `/record-intro/${next}`),
    [router],
  );
  const [take, setTake] = useState<Take | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submission, setSubmission] = useState<IntroVideoSubmission | null>(null);
  const takeUrlRef = useRef<string | null>(null);

  // OTP guard: the recording page is only for users who passed OTP this session.
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    if (sessionStorage.getItem("jodii:otp-verified") === "1") setAllowed(true);
    else router.replace("/register/1");
  }, [router]);

  // Registration answers live in sessionStorage, so read them after mount.
  useEffect(() => {
    const p = readIntroProfile();
    setProfile(p);
    const params = new URLSearchParams(window.location.search);
    const forced = params.get("lang") as IntroLanguage | null;
    if (forced && LANGS.includes(forced)) {
      setLang(forced);
    } else if (p.narrationLanguage) {
      setLang(p.narrationLanguage);
    }
    const next = safeNext(params.get("next"));
    if (next) setNextHref(next);
  }, []);

  // Refreshing /preview or /saved loses the take, so go back to the start.
  useEffect(() => {
    if (allowed && (stage === "preview" || stage === "saved") && !take) router.replace("/record-intro");
  }, [allowed, stage, take, router]);

  // Each screen starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);

  /** Replaces the current take, freeing the previous video's memory. */
  const replaceTake = useCallback((next: Take | null) => {
    if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
    takeUrlRef.current = next?.url ?? null;
    setTake(next);
  }, []);

  useEffect(
    () => () => {
      if (takeUrlRef.current) URL.revokeObjectURL(takeUrlRef.current);
      takeUrlRef.current = null;
    },
    [],
  );

  const prompts = useMemo(() => buildIntroPrompts(profile, lang), [profile, lang]);
  const forOther = isForSomeoneElse(profile);

  const onFinished = useCallback(
    (t: RecordedTake) => {
      replaceTake({ ...t, url: URL.createObjectURL(t.blob) });
      setSubmitError(null);
      setStage("preview");
    },
    [replaceTake, setStage],
  );

  // Leaving the camera keeps an earlier take, so "Record again" → close returns to it.
  const onExitCamera = useCallback(() => setStage("welcome"), [setStage]);

  const onConfirm = async () => {
    if (!take || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      setSubmission(await submitIntroVideo(take));
      setStage("saved");
    } catch {
      setSubmitError("We couldn’t add your video right now. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!allowed) return null;

  if (stage === "camera") {
    return (
      <GuidedVideoRecorder
        prompts={prompts}
        lang={lang}
        forName={profile.name}
        forSomeoneElse={forOther}
        onFinished={onFinished}
        onExit={onExitCamera}
      />
    );
  }

  if (stage === "preview" && take) {
    return (
      <VideoPreview
        key={take.url}
        url={take.url}
        durationMs={take.durationMs}
        interrupted={take.interrupted}
        submitting={submitting}
        submitError={submitError}
        onConfirm={onConfirm}
        onRetake={() => setStage("camera")}
      />
    );
  }

  if (stage === "saved" && take && submission) {
    return (
      <IntroSaved
        take={take}
        submission={submission}
        fileName={introVideoFileName(take.mimeType, profile.name)}
        onContinue={() => router.push(nextHref)}
        onBack={() => setStage("preview")}
      />
    );
  }

  return (
    <VideoIntroWelcome
      name={profile.name}
      recordingFor={forOther ? profile.role : null}
      lang={lang}
      onLangChange={setLang}
      onStart={() => setStage("camera")}
      onBack={() => {
        // Always land on register/1 with the intro-style bottom sheet open
        // (field-wizard reads this flag). Not history.back(): after the
        // camera, the previous entry would be /record-intro/camera.
        sessionStorage.setItem(INTRO_REOPEN_KEY, "1");
        router.replace("/register/1");
      }}
    />
  );
}

function IntroSaved({
  take,
  submission,
  fileName,
  onContinue,
  onBack,
}: {
  take: Take;
  submission: IntroVideoSubmission;
  fileName: string;
  onContinue: () => void;
  onBack: () => void;
}) {
  return (
    <div className={`${s.page} ri-root`}>
      <header className="onb-header">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <BrandWordmark className={s.logo} />
      </header>
      <main className={`screen ${s.screenEnter}`} style={{ paddingBottom: 176 }}>
        <div className={`${s.statusIcon} ${s.statusIconOk}`}>
          <CheckIcon size={28} />
        </div>
        <h1 className={s.title}>Your introduction is saved</h1>
        <p className={s.lead} role="status">
          Well done. A short video helps people get to know you before they message.
        </p>

        <div className={s.thumb}>
          <video src={take.url} muted playsInline preload="metadata" aria-label="Your saved introduction" />
        </div>

        {submission.mode === "local-demo" ? (
          <p className={s.demoNote}>
            <strong>Demo mode: not uploaded</strong>
            This build has no video upload service yet, so your video is kept on this device for this visit only.
            Nothing was sent to a server. Download a copy if you&rsquo;d like to keep it.
          </p>
        ) : null}
      </main>
      <div className="cta-bar">
        <div className={s.ctaStack}>
          <button type="button" className="btn-primary" onClick={onContinue}>
            Continue
          </button>
          <a className="btn-secondary" href={take.url} download={fileName} style={{ width: "100%" }}>
            Download a copy
          </a>
          <button type="button" className="btn-secondary" onClick={onBack}>
            Back
          </button>
        </div>
      </div>
    </div>
  );
}
