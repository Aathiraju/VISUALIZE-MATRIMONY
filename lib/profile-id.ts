// The user's own profile id on the backend. Browser only (sessionStorage).

export const PROFILE_ID_KEY = "jodii:profile-id";

type ProfileRow = { id?: string; name?: string; dob?: string; created_at?: string };

function savedProfile(): ProfileRow {
  try {
    return JSON.parse(sessionStorage.getItem("jodii:onboarding-response") ?? "{}")?.profile ?? {};
  } catch {
    return {};
  }
}

export function readProfileId(): string | null {
  try {
    return sessionStorage.getItem(PROFILE_ID_KEY);
  } catch {
    return null;
  }
}

/**
 * GET /api/profiles and save the id of the user's own profile: the one the
 * onboarding API returned, or else the newest with the same name and dob.
 */
export async function syncProfileId(): Promise<string | null> {
  const mine = savedProfile();
  const res = await fetch("/api/profiles", { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  const list = (await res.json()) as ProfileRow[];
  if (!Array.isArray(list)) return null;
  const found =
    list.find((p) => mine.id && p.id === mine.id) ??
    list
      .filter((p) => mine.name && p.name === mine.name && (!mine.dob || p.dob === mine.dob))
      .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")))[0];
  if (!found?.id) return null;
  sessionStorage.setItem(PROFILE_ID_KEY, found.id);
  return found.id;
}
