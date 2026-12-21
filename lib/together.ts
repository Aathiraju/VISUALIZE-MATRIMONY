// Matches' video jobs and the "together" film of the user + a match.
// Browser only (sessionStorage).

import { type FilmFormat, WATCH_BASE } from "./video-job";

/** The other gender's finished films (GET /api/jobs list), saved when Matches opens. */
export const MATCH_JOBS_KEY = "jodii:match-jobs";

export type MatchJob = {
  job_id: string;
  /** whose film: one person's 2D and 3D films share it */
  profile_id?: string | null;
  type?: "individual_intro" | "couple_story" | string;
  film_format?: FilmFormat | null;
  title?: string | null;
  display_name?: string | null;
  gender?: string | null;
  status?: string;
  watch_url?: string | null;
  total_duration_s?: number | null;
  created_at?: string | null;
};

export type TogetherState = {
  state: "running" | "done" | "failed" | "none";
  watch_url?: string;
  error?: string;
  /** both films' format: 3D -> the together film, 2D -> the couple film */
  film_format?: FilmFormat;
};

/** The signed-up user's gender from register/1 ("0" female, "1" male). */
export function loginGender(): "male" | "female" | null {
  try {
    const g = JSON.parse(sessionStorage.getItem("jodii:p1") ?? "{}").gender;
    return g === "0" ? "female" : g === "1" ? "male" : null;
  } catch {
    return null;
  }
}

/** GET /api/jobs?status=succeeded&gender=<login gender>&limit=50 and save the list. */
export async function loadMatchJobs(): Promise<MatchJob[]> {
  const gender = loginGender();
  const q = new URLSearchParams({ status: "succeeded", limit: "50" });
  if (gender) q.set("gender", gender);
  const res = await fetch(`/api/jobs?${q}`, { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  const list = (await res.json()) as MatchJob[];
  const jobs = Array.isArray(list) ? list.filter((j) => j?.job_id) : [];
  sessionStorage.setItem(MATCH_JOBS_KEY, JSON.stringify(jobs));
  window.dispatchEvent(new Event("jodii:liked-you")); // the Liked tab count (lib/liked-you-seen)
  return jobs;
}

export function readMatchJobs(): MatchJob[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(MATCH_JOBS_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** One person on the Liked you list, with their 2D and / or 3D intro film. */
export type MatchPerson = {
  /** profile id (or the job id for a couple film / a job with no profile id) */
  key: string;
  name: string;
  videos: Partial<Record<FilmFormat, MatchJob>>;
  /** the formats this person has, 2D first */
  formats: FilmFormat[];
  /** every job id in the group (for "seen") */
  jobIds: string[];
};

const FORMAT_ORDER: FilmFormat[] = ["2d", "3d"];

/** One card per person: their newest 2D film and newest 3D film (the list is newest first).
 *  Older films of the same person and format are dropped. Couple films stay one card each. */
export function groupMatchJobs(jobs: MatchJob[]): MatchPerson[] {
  const out: MatchPerson[] = [];
  const byKey = new Map<string, MatchPerson>();
  for (const job of jobs) {
    const intro = (job.type ?? "individual_intro") === "individual_intro";
    const key = intro && job.profile_id ? job.profile_id : job.job_id;
    const format: FilmFormat = job.film_format === "3d" ? "3d" : "2d";
    let person = byKey.get(key);
    if (!person) {
      person = { key, name: job.display_name || job.title || "Match", videos: {}, formats: [], jobIds: [] };
      byKey.set(key, person);
      out.push(person);
    }
    person.jobIds.push(job.job_id);
    if (!person.videos[format]) person.videos[format] = job;
  }
  for (const p of out) p.formats = FORMAT_ORDER.filter((f) => p.videos[f]);
  return out;
}

/** Starts the merged film of two films in the same format, or hands back the one already made
 *  (force: make it again). */
export async function startTogether(jobA: string, jobB: string, force = false): Promise<TogetherState> {
  const res = await fetch("/api/together", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ job_a: jobA, job_b: jobB, force }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { state: "failed", error: body?.detail ?? body?.error ?? `HTTP ${res.status}` };
  return body as TogetherState;
}

export async function togetherStatus(jobA: string, jobB: string): Promise<TogetherState> {
  const res = await fetch(`/api/together/${encodeURIComponent(jobA)}/${encodeURIComponent(jobB)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as TogetherState;
}

/** The backend page that plays the film (watch_url is a path on the backend). */
export function togetherWatchUrl(s: TogetherState, jobA: string, jobB: string): string {
  const path = s.watch_url || `/watch/together/${jobA}/${jobB}`;
  return /^https?:/.test(path) ? path : `${WATCH_BASE}${path}`;
}
