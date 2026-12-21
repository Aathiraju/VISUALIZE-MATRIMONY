"use client";

import { useSyncExternalStore } from "react";

// Liked profiles, kept in localStorage (there is no backend for likes yet) so
// they survive reloads and are shared by the Matches feed and the Liked page.
// Stored as profile ids in the order they were liked, oldest first.

const KEY = "jodii:liked-profiles";
const EMPTY: readonly string[] = [];

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedIds: readonly string[] = EMPTY;

function read(): readonly string[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return cachedIds; // storage blocked (private mode etc.): keep in-memory state
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      cachedIds = Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : EMPTY;
    } catch {
      cachedIds = EMPTY;
    }
  }
  return cachedIds;
}

function write(ids: readonly string[]) {
  cachedIds = ids;
  cachedRaw = JSON.stringify(ids);
  try {
    localStorage.setItem(KEY, cachedRaw);
  } catch {
    // ignore: still updated in memory for this visit
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab liked/unliked a profile.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Current liked ids, read straight from storage (client only). */
export function getLikedIds(): readonly string[] {
  return read();
}

/** Liked profile ids, oldest like first. Empty during server render. */
export function useLikedIds(): readonly string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Like or unlike a profile. Returns true if it is now liked. */
export function toggleLike(id: string): boolean {
  const ids = read();
  if (ids.includes(id)) {
    write(ids.filter((v) => v !== id));
    return false;
  }
  write([...ids, id]);
  return true;
}

// The profile liked most recently in this tab, so the Liked page can
// highlight it once ("Just liked"). Kept in sessionStorage; read-and-clear.
const JUST_LIKED_KEY = "jodii:just-liked";

export function markJustLiked(id: string) {
  try {
    sessionStorage.setItem(JUST_LIKED_KEY, id);
  } catch {
    // ignore
  }
}

export function peekJustLiked(): string | null {
  try {
    return sessionStorage.getItem(JUST_LIKED_KEY);
  } catch {
    return null;
  }
}

export function clearJustLiked() {
  try {
    sessionStorage.removeItem(JUST_LIKED_KEY);
  } catch {
    // ignore
  }
}
