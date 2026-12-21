// POST /api/onboarding with everything collected so far (register/1, register/2,
// the "About you" answers and the Jodi AI chat). Used by register/3's submit and
// by Jodi AI's "Review & save". Browser only (sessionStorage).

import { buildOnboardingPayload } from "./onboarding-payload";
import { saveJobId } from "./video-job";

/** Saved on success: { profile, job: { job_id, status, watch_url } }. */
export const ONBOARDING_RESPONSE_KEY = "jodii:onboarding-response";

export type SubmitResult = { ok: true } | { ok: false; error: string };

const GENERIC = "We couldn't save your details. Please try again.";

export async function submitOnboarding(aboutYou: Record<string, string>): Promise<SubmitResult> {
  const payload = buildOnboardingPayload(aboutYou);
  const photo = typeof payload.photo === "string" ? payload.photo : "";
  console.log("[jodii] onboarding payload", { ...payload, photo: photo ? `<base64 ${photo.length} chars>` : undefined });
  try {
    const res = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await res.text();
    console.log("[jodii] onboarding response", res.status, body);
    if (!res.ok) {
      // 422 carries { detail: [{ loc, msg }] }: surface the first message.
      let msg = GENERIC;
      try {
        const d = JSON.parse(body)?.detail?.[0];
        if (d?.msg) msg = `${String(d.loc?.at(-1) ?? "").replaceAll("_", " ")}: ${d.msg}`;
      } catch {
        /* keep generic message */
      }
      return { ok: false, error: msg };
    }
    sessionStorage.setItem(ONBOARDING_RESPONSE_KEY, body);
    saveJobId(body); // the intro video is made from this job
    return { ok: true };
  } catch (err) {
    console.error("[jodii] onboarding request failed", err);
    return { ok: false, error: GENERIC };
  }
}

/** True once the profile was saved (by register/3 or by Jodi AI). */
export function isOnboarded() {
  try {
    return sessionStorage.getItem(ONBOARDING_RESPONSE_KEY) !== null;
  } catch {
    return false;
  }
}
