// The Liked tab's red count: "Liked you" films the user has not looked at yet.
// The films come from GET /api/jobs (saved by loadMatchJobs); opening the
// Liked you tab marks them seen, so the count clears. Browser only.

import { useSyncExternalStore } from "react";

import { groupMatchJobs, readMatchJobs } from "./together";

const SEEN_KEY = "jodii:liked-you-seen";
/** Fired when the films list or the seen list changes in this tab. */
export const LIKED_YOU_EVENT = "jodii:liked-you";

function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function unseenCount(): number {
  const seen = new Set(readSeen());
  // one per person (a 2D and a 3D film of the same person count once)
  return groupMatchJobs(readMatchJobs()).filter((p) => p.jobIds.some((id) => !seen.has(id))).length;
}

function subscribe(cb: () => void) {
  window.addEventListener(LIKED_YOU_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(LIKED_YOU_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Unseen "Liked you" films; 0 on the server. */
export function useLikedYouUnseen(): number {
  return useSyncExternalStore(subscribe, unseenCount, () => 0);
}

/** The user has looked at these films (the Liked you tab is open). */
export function markLikedYouSeen(jobIds: string[]) {
  const seen = readSeen();
  const add = jobIds.filter((id) => !seen.includes(id));
  if (!add.length) return;
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, ...add]));
  } catch {}
  window.dispatchEvent(new Event(LIKED_YOU_EVENT));
}
