// "Make a reel" requests sent from the Liked-you cards (UI only for now: no
// backend call). Kept for the session: job id -> when it was sent (ms).
// For PENDING_MS after sending the card shows "Pending", then "Watch reel".

const KEY = "jodii:reel-requests";
export const PENDING_MS = 5000;

export type ReelRequests = Record<string, number>;

export function readReelRequests(): ReelRequests {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export function saveReelRequest(jobId: string): ReelRequests {
  const next = { ...readReelRequests(), [jobId]: Date.now() };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full / private mode: the state still lives in memory */
  }
  return next;
}

export type ReelState = "none" | "pending" | "ready";

export function reelState(requests: ReelRequests, jobId: string, now: number): ReelState {
  const sentAt = requests[jobId];
  if (!sentAt) return "none";
  return now - sentAt < PENDING_MS ? "pending" : "ready";
}
