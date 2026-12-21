// The backend profile behind a match's film. Browser only.
//
// GET /api/jobs gives a film's name and gender but not its profile id, so the
// profile is found in GET /api/profiles by name + gender: the newest one made
// at or before the film (a film is made right after its profile is saved).

import { readMatchJobs, type MatchJob } from "./together";

export type MatchProfile = {
  id: string;
  name: string;
  gender?: string;
  age?: number;
  dob?: string;
  details?: Record<string, unknown>;
  about_me?: string;
  daily_routine?: string;
  hobbies?: string[];
  personality?: string[];
  partner_expectations?: string;
  keywords?: string[] | null;
  created_at?: string;
};

async function findJob(jobId: string): Promise<MatchJob | null> {
  const saved = readMatchJobs().find((j) => j.job_id === jobId);
  if (saved) return saved;
  const res = await fetch(`/api/jobs?id=${encodeURIComponent(jobId)}`, { cache: "no-store" });
  if (!res.ok) return null;
  const job = (await res.json()) as MatchJob;
  return job?.job_id ? job : null;
}

export async function loadMatchProfile(jobId: string): Promise<MatchProfile | null> {
  const job = await findJob(jobId);
  // a couple film's display_name is "A & B": the first person is the film's owner
  const name = (job?.display_name ?? "").split(" & ")[0].trim();
  if (!name) return null;
  const res = await fetch("/api/profiles", { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  const list = (await res.json()) as MatchProfile[];
  if (!Array.isArray(list)) return null;
  const same = list
    .filter((p) => p?.name?.trim().toLowerCase() === name.toLowerCase())
    .filter((p) => !job?.gender || !p.gender || p.gender === job.gender)
    .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
  const madeBy = job?.created_at;
  return (madeBy && same.find((p) => String(p.created_at ?? "") <= madeBy)) || same[0] || null;
}

let profilesById: Promise<Map<string, MatchProfile>> | null = null;

/** GET /api/profiles once per page, by id: the details shown on the stored-video cards
 *  (name, age, city). A failed load is forgotten, so the next card tries again. */
export function loadProfilesById(): Promise<Map<string, MatchProfile>> {
  profilesById ??= fetch("/api/profiles", { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : []))
    .then((list: MatchProfile[]) => new Map((Array.isArray(list) ? list : []).filter((p) => p?.id).map((p) => [p.id, p])))
    .catch((e) => {
      profilesById = null;
      throw e;
    });
  return profilesById;
}
