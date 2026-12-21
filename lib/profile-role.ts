// Maps the Jodii PROFILECREATEDBY catalog ID to a stable, language-agnostic
// role tag. Keying off the ID (not the localized label) lets profile-for
// behavior (gender inference, name-field label) work for every language the
// API supports without per-language string matching.
//
// IDs come from the registrationform/v1 PROFILECREATEDBY dictionary and are
// stable across the upstream catalog.

export type ProfileRole =
  | "self"
  | "son"
  | "daughter"
  | "brother"
  | "sister"
  | "friend"
  | "relative";

const ROLE_BY_ID: Record<number, ProfileRole> = {
  1: "self",
  4: "son",
  5: "daughter",
  8: "brother",
  9: "sister",
  10: "friend",
  11: "relative",
};

export function roleOf(id: string | number | undefined | null): ProfileRole | null {
  if (id == null || id === "") return null;
  const n = Number(id);
  if (!Number.isFinite(n)) return null;
  return ROLE_BY_ID[n] ?? null;
}

export const FEMALE = 0;
export const MALE = 1;

export function inferGenderFromRole(role: ProfileRole | null): number | null {
  if (role === "son" || role === "brother") return MALE;
  if (role === "daughter" || role === "sister") return FEMALE;
  return null;
}

// Indian Prohibition of Child Marriage Act minimums.
export const MIN_AGE_MALE = 21;
export const MIN_AGE_FEMALE = 18;

export function minAgeFor(gender: number | null | undefined): number | null {
  if (gender === MALE) return MIN_AGE_MALE;
  if (gender === FEMALE) return MIN_AGE_FEMALE;
  return null;
}

export function ageInYears(
  now: Date,
  year: number,
  month: number,
  day: number,
): number {
  let age = now.getFullYear() - year;
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if (m < month || (m === month && d < day)) age -= 1;
  return age;
}
