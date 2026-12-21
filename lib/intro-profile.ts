import { ageOf } from "./age-of";
import { NOT_WORKING_OCCUPATION_ID } from "./occupation";
import { roleOf, type ProfileRole } from "./profile-role";
import { getCityGroups, getRefData } from "./ref-data";
import type { RefItem } from "./ref-types";

// Reads the answers saved by the registration steps and turns them into the
// plain, human-readable facts that /record-intro uses for its speaking cues.
//
// Storage written by app/register/step-form.tsx (sessionStorage):
//   jodii:p1  profile_for, name, gender ("1" male / "0" female), marital_status,
//             num_children, age, height, mother_tongue, religion, caste   (catalog IDs)
//   jodii:p2  education, occupation, monthly_income, country, state, city,
//             eating_habits, home_same_as_current ("yes"|"no"), home_state, home_city
//   jodii:p3  about_me, daily_routine, hobbies ("Cricket, Yoga"), personality,
//             partner_expectations, narration_language ("ta" | "ta-en")
//
// Dropdown values are catalog IDs, so every one is resolved through the same
// reference data the form uses. Sensitive answers (income, caste, religion,
// marital status, children, height) are deliberately not read here, so they
// can never reach a prompt by accident.

export type IntroProfile = {
  name?: string;
  age?: number;
  gender?: "m" | "f";
  /** Who the profile is for; anything other than "self" means someone else is filling it in. */
  role: ProfileRole | null;
  homeTown?: string;
  currentCity?: string;
  motherTongue?: string;
  education?: string;
  occupation?: string;
  notWorking: boolean;
  eatingHabit?: "veg" | "nonveg" | "egg";
  dailyRoutine?: string;
  hobbies: string[];
  personality: string[];
  partnerExpectations?: string;
  narrationLanguage?: "ta" | "ta-en";
};

export const EMPTY_PROFILE: IntroProfile = { role: null, notWorking: false, hobbies: [], personality: [] };

type Bag = Record<string, string | undefined>;

function readBag(key: string): Bag {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "{}");
    return value && typeof value === "object" ? (value as Bag) : {};
  } catch {
    return {};
  }
}

const flat = (groups: { items: RefItem[] }[]) => groups.flatMap((g) => g.items);

function nameOf(items: RefItem[], id: string | undefined): string | undefined {
  if (id == null || id === "") return undefined;
  return items.find((i) => String(i.id) === String(id))?.name;
}

function cityName(stateId: string | undefined, cityId: string | undefined): string | undefined {
  if (!stateId || !cityId) return undefined;
  const name = nameOf(flat(getCityGroups(Number(stateId))), cityId);
  // The reference data has placeholder cities ("City A") for states without a list.
  return name && !/^City [A-Z]$/.test(name) ? name : undefined;
}

function text(value: string | undefined, max = 400): string | undefined {
  const v = value?.replace(/\s+/g, " ").trim();
  return v ? v.slice(0, max) : undefined;
}

function list(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

const FOOD: Record<string, IntroProfile["eatingHabit"]> = {
  Vegetarian: "veg",
  "Non-Vegetarian": "nonveg",
  Eggetarian: "egg",
};

/** Client-only: reads sessionStorage. Returns EMPTY_PROFILE when nothing was saved. */
export function readIntroProfile(): IntroProfile {
  if (typeof window === "undefined") return EMPTY_PROFILE;
  const p1 = readBag("jodii:p1");
  const p2 = readBag("jodii:p2");
  const p3 = readBag("jodii:p3");
  const ref = getRefData();

  const age = ageOf(p1) ?? 0;
  const currentCity = cityName(p2.state, p2.city);
  const homeTown =
    p2.home_same_as_current === "no" ? cityName(p2.home_state, p2.home_city) : currentCity;
  const occupation = nameOf(ref.occupations, p2.occupation);
  const food = nameOf(ref.eatingHabits, p2.eating_habits);
  const narration = p3.narration_language;

  return {
    name: text(p1.name, 40),
    age: Number.isFinite(age) && age >= 18 && age <= 99 ? age : undefined,
    gender: p1.gender === "0" ? "f" : p1.gender === "1" ? "m" : undefined,
    role: roleOf(p1.profile_for),
    homeTown,
    currentCity,
    motherTongue: nameOf(flat(ref.motherTongueGroups), p1.mother_tongue),
    education: nameOf(ref.educations, p2.education),
    occupation,
    notWorking: p2.occupation === String(NOT_WORKING_OCCUPATION_ID),
    eatingHabit: food ? FOOD[food] : undefined,
    dailyRoutine: text(p3.daily_routine),
    hobbies: list(p3.hobbies),
    personality: list(p3.personality),
    partnerExpectations: text(p3.partner_expectations),
    narrationLanguage: narration === "ta" || narration === "ta-en" ? narration : undefined,
  };
}

/** True when at least one answer that feeds a prompt was found. */
export function hasRegistrationData(p: IntroProfile): boolean {
  return Boolean(
    p.name ||
      p.age ||
      p.homeTown ||
      p.motherTongue ||
      p.education ||
      p.occupation ||
      p.eatingHabit ||
      p.dailyRoutine ||
      p.hobbies.length ||
      p.personality.length ||
      p.partnerExpectations,
  );
}

/** The profile belongs to someone other than the person holding the phone. */
export function isForSomeoneElse(p: IntroProfile): boolean {
  return p.role != null && p.role !== "self";
}
