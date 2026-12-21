// Submission of the recorded intro video.
//
// There is no video upload API in this project yet: app/api/photo/upload is a
// stub that only accepts photos, and the onboarding backend
// (ONBOARDING_API_URL) takes JSON only. So "Add to my profile" runs a LOCAL
// DEMONSTRATION: the video stays in this browser tab (an object URL) and only
// a small record of it is written to sessionStorage. Nothing is sent to a
// server and no success response is faked.
//
// To connect a real backend, replace the body of submitIntroVideo() with a
// multipart POST (e.g. FormData with "video" = blob, filename from
// introVideoFileName()) and return { mode: "uploaded", ... } from its response.

export type IntroVideoSubmission =
  | { mode: "local-demo"; savedAt: string }
  | { mode: "uploaded"; savedAt: string; videoId: string };

import { saveRecordedIntro } from "./recorded-intro";

export const INTRO_VIDEO_STORAGE_KEY = "jodii:intro-video";

export function introVideoFileName(mimeType: string, name?: string): string {
  const slug = (name ?? "my").trim().replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase() || "my";
  return `${slug}-jodii-intro.${mimeType.includes("mp4") ? "mp4" : "webm"}`;
}

export async function submitIntroVideo(take: {
  blob: Blob;
  mimeType: string;
  durationMs: number;
}): Promise<IntroVideoSubmission> {
  const savedAt = new Date().toISOString();
  try {
    sessionStorage.setItem(
      INTRO_VIDEO_STORAGE_KEY,
      JSON.stringify({
        status: "local-demo",
        savedAt,
        mimeType: take.mimeType,
        sizeBytes: take.blob.size,
        durationMs: Math.round(take.durationMs),
      }),
    );
  } catch {
    /* storage full or disabled: the demo still works for this screen */
  }
  // keep the video itself in this browser so /done can play it after Jodi AI
  await saveRecordedIntro(take.blob).catch((e) => console.warn("[jodii] could not keep the intro video", e));
  return { mode: "local-demo", savedAt };
}
