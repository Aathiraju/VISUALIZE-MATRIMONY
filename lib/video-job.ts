import { readProfileId } from "./profile-id";

// The intro-video job created by POST /api/onboarding
// (response: { profile, job: { job_id, status, watch_url } }). Browser only.

/** The job id on its own, saved when the profile is saved. */
export const JOB_ID_KEY = "jodii:job-id";

export type JobStatus = "queued" | "scripting" | "voicing" | "succeeded" | "failed";

export type FilmFormat = "2d" | "3d";

export type Job = {
  job_id: string;
  profile_id?: string | null;
  film_format?: FilmFormat | null;
  status: JobStatus;
  progress_pct?: number | null;
  title?: string | null;
  display_name?: string | null;
  error?: string | null;
};

/** Browser-facing URL of the backend, for the /watch/{job_id} page. */
export const WATCH_BASE = process.env.NEXT_PUBLIC_ONBOARDING_API_BASE ?? "http://localhost:8000";

export function watchUrl(jobId: string) {
  return `${WATCH_BASE}/watch/${encodeURIComponent(jobId)}`;
}

/** Saves the job id from an onboarding response body (JSON text). */
export function saveJobId(responseBody: string) {
  try {
    sessionStorage.removeItem(FORMAT_JOBS_KEY); // a new profile: forget the last one's 2D / 3D videos
    const id = JSON.parse(responseBody)?.job?.job_id;
    if (typeof id === "string" && id) sessionStorage.setItem(JOB_ID_KEY, id);
    else sessionStorage.removeItem(JOB_ID_KEY);
  } catch {
    /* not JSON: no job */
  }
}

export function readJobId(): string | null {
  try {
    const id = sessionStorage.getItem(JOB_ID_KEY);
    if (id) return id;
    return JSON.parse(sessionStorage.getItem("jodii:onboarding-response") ?? "{}")?.job?.job_id ?? null;
  } catch {
    return null;
  }
}

/** Job id of each format this person has (the 2D / 3D switch under the video). */
const FORMAT_JOBS_KEY = "jodii:format-jobs";

export function readFormatJobs(): Partial<Record<FilmFormat, string>> {
  try {
    return JSON.parse(sessionStorage.getItem(FORMAT_JOBS_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export function saveFormatJob(format: FilmFormat, jobId: string) {
  try {
    sessionStorage.setItem(FORMAT_JOBS_KEY, JSON.stringify({ ...readFormatJobs(), [format]: jobId }));
  } catch {
    /* storage blocked: the switch still works for this page */
  }
}

export function forgetFormatJob(format: FilmFormat, jobId: string) {
  const jobs = readFormatJobs();
  if (jobs[format] !== jobId) return;
  delete jobs[format];
  try {
    sessionStorage.setItem(FORMAT_JOBS_KEY, JSON.stringify(jobs));
  } catch {
    /* storage blocked */
  }
}

/** Starts (or finds) this person's video in the given format. Returns its job id. */
export async function startFormatJob(profileId: string, format: FilmFormat): Promise<string> {
  const res = await fetch("/api/videos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ profile_id: profileId, film_format: format }),
  });
  const data = (await res.json().catch(() => ({}))) as { job_id?: string; error?: string; detail?: string };
  if (!res.ok || !data.job_id) throw new Error(data.error ?? data.detail ?? `Request failed (${res.status})`);
  saveFormatJob(format, data.job_id);
  return data.job_id;
}

/** GET /api/jobs/{job_id}, through our server-side proxy. */
export async function fetchJob(jobId: string): Promise<Job> {
  const res = await fetch(`/api/jobs?id=${encodeURIComponent(jobId)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as Job;
}

export type MyVideo = { job_id: string; status: JobStatus; watch_url?: string };

/** GET /api/profiles/{id}/videos: this person's newest 2D and 3D intro film (not failed). */
export async function fetchProfileVideos(profileId: string): Promise<Partial<Record<FilmFormat, MyVideo>>> {
  const res = await fetch(`/api/videos?profile_id=${encodeURIComponent(profileId)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  const body = (await res.json()) as Partial<Record<FilmFormat, MyVideo | null>>;
  const out: Partial<Record<FilmFormat, MyVideo>> = {};
  for (const f of ["2d", "3d"] as const) {
    const v = body[f];
    if (v?.job_id) {
      out[f] = v;
      saveFormatJob(f, v.job_id); // the intro screen's 2D / 3D switch knows it too
    }
  }
  return out;
}

/** The signed-up user's own profile id: saved, or read from their intro film's job. */
export async function myProfileId(): Promise<string | null> {
  const saved = readProfileId();
  if (saved) return saved;
  const jobId = readJobId() ?? Object.values(readFormatJobs())[0] ?? null;
  if (!jobId) return null;
  const job = await fetchJob(jobId).catch(() => null);
  return job?.profile_id ?? null;
}
