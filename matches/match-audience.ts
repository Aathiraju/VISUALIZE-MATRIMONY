"use client";

import { useSyncExternalStore } from "react";

import { myGender } from "@/app/menu/my-profile";

// Which match list the signed-up user sees: a female user (register/1 gender
// "0") sees PROFILES_MALE, everyone else sees PROFILES.

function isFemaleViewer(): boolean {
  const g = myGender(); // a gender changed in Menu > Edit profile wins
  if (g) return g === "female";
  try {
    return JSON.parse(sessionStorage.getItem("jodii:p1") ?? "{}").gender === "0";
  } catch {
    return false;
  }
}

const noop = () => () => {};

/** null while rendering on the server / hydrating, then the right list. */
export function useProfilesForViewer<T>(forMaleViewer: T, forFemaleViewer: T): T | null {
  const female = useSyncExternalStore(noop, isFemaleViewer, () => null);
  if (female === null) return null;
  return female ? forFemaleViewer : forMaleViewer;
}
