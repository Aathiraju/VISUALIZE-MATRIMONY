// The user's own profile as the Menu shows and edits it.
//
// Base: the answers given during onboarding (read through the same builder
// the submit uses). With no onboarding answers on this device, a demo
// profile stands in so the screens are never empty. Edits made in the Menu
// are kept on top, in their own key, so onboarding's answers stay untouched.

import data from "@/lib/ref-data.json";
import { HOBBIES, PERSONALITY } from "@/lib/about-options";
import { buildOnboardingPayload, PHOTO_KEY } from "@/lib/onboarding-payload";

export const EDITS_KEY = "jodii:profile-edits";

export type FieldKey =
  | "name" | "profile_for" | "gender" | "dob" | "height" | "marital_status" | "mother_tongue"
  | "religion" | "caste" | "education" | "occupation" | "monthly_income"
  | "state" | "city" | "eating_habits" | "hobbies" | "personality"
  | "about_me" | "daily_routine" | "partner_expectations";

export type Profile = Record<FieldKey, string>; // lists are "A, B, C"; dob is YYYY-MM-DD

type Item = { id: number; name: string };
const flat = (groups: { items: Item[] }[]) => groups.flatMap((g) => g.items);
const names = (items: Item[]) => [...new Set(items.map((i) => i.name))];

export type Editor =
  | { type: "text"; max?: number }
  | { type: "textarea"; max?: number }
  | { type: "date" }
  | { type: "select"; options: (p: Profile) => string[] }
  | { type: "chips"; options: string[] };

export type Field = { key: FieldKey; editor: Editor };

const religions = flat(data.religionGroups);
const states = flat(data.stateGroups);

function castesFor(p: Profile): string[] {
  const m = data.castes as Record<string, Item[]>;
  const id = religions.find((r) => r.name === p.religion)?.id;
  return names(m[String(id)] ?? m.default);
}
function citiesFor(p: Profile): string[] {
  const m = data.cities as Record<string, Item[]>;
  const id = states.find((s) => s.name === p.state)?.id;
  return names(m[String(id)] ?? m.default ?? []);
}

export const SECTIONS: { id: string; fields: Field[] }[] = [
  {
    id: "basic",
    fields: [
      { key: "name", editor: { type: "text", max: 40 } },
      { key: "profile_for", editor: { type: "select", options: () => names(data.profileCreatedBy) } },
      { key: "gender", editor: { type: "select", options: () => ["Female", "Male"] } },
      { key: "dob", editor: { type: "date" } },
      { key: "height", editor: { type: "select", options: () => names(flat(data.heightGroups)) } },
      { key: "marital_status", editor: { type: "select", options: () => names(data.maritalStatuses) } },
      { key: "mother_tongue", editor: { type: "select", options: () => names(flat(data.motherTongueGroups)) } },
    ],
  },
  {
    id: "community",
    fields: [
      { key: "religion", editor: { type: "select", options: () => names(religions) } },
      { key: "caste", editor: { type: "select", options: castesFor } },
    ],
  },
  {
    id: "career",
    fields: [
      { key: "education", editor: { type: "select", options: () => names(data.educations) } },
      { key: "occupation", editor: { type: "select", options: () => names(data.occupations) } },
      { key: "monthly_income", editor: { type: "select", options: () => names(data.incomes) } },
    ],
  },
  {
    id: "lifestyle",
    fields: [
      { key: "state", editor: { type: "select", options: () => names(states) } },
      { key: "city", editor: { type: "select", options: citiesFor } },
      { key: "eating_habits", editor: { type: "select", options: () => names(data.eatingHabits) } },
      { key: "hobbies", editor: { type: "chips", options: HOBBIES } },
      { key: "personality", editor: { type: "chips", options: PERSONALITY } },
    ],
  },
  {
    id: "about",
    fields: [
      { key: "about_me", editor: { type: "textarea", max: 400 } },
      { key: "daily_routine", editor: { type: "textarea", max: 400 } },
      { key: "partner_expectations", editor: { type: "textarea", max: 400 } },
    ],
  },
];

/** Shown when this device has no onboarding answers. */
export const DEMO_PROFILE: Profile = {
  name: "Ananya Krishnan",
  profile_for: "Myself",
  gender: "Female",
  dob: "1997-08-14",
  height: "5ft 3in - 160cm",
  marital_status: "Never Married",
  mother_tongue: "Tamil",
  religion: "Hindu",
  caste: "Iyer",
  education: "B.E / B.Tech",
  occupation: "Software Professional",
  monthly_income: "₹50,000 - ₹1,00,000",
  state: "Tamil Nadu",
  city: "Chennai",
  eating_habits: "Vegetarian",
  hobbies: "Music, Travel, Reading",
  personality: "Calm, Caring, Family-oriented",
  about_me: "I'm a software engineer in Chennai who loves Carnatic music, weekend trips and a good book with filter coffee.",
  daily_routine: "Morning walk and yoga, office from 9 to 6, evenings with family or music practice.",
  partner_expectations: "Someone kind, honest and family-oriented, who respects careers and enjoys simple things in life.",
};

const str = (v: unknown) => (Array.isArray(v) ? v.join(", ") : v == null ? "" : String(v).trim());

function readJson<T>(key: string, fallback: T): T {
  try {
    return { ...fallback, ...(JSON.parse(sessionStorage.getItem(key) ?? "{}") as T) };
  } catch {
    return fallback;
  }
}

/** Onboarding answers in this model, or null when there are none. */
function fromOnboarding(): Profile | null {
  const p = buildOnboardingPayload(readJson<Record<string, string>>("jodii:p3", {}));
  if (!p.name) return null;
  const pad = (n: unknown) => String(n).padStart(2, "0");
  const gender = str(p.gender);
  return {
    name: str(p.name),
    profile_for: str(p.profile_for),
    gender: gender && gender[0].toUpperCase() + gender.slice(1),
    dob: p.dob_year ? `${p.dob_year}-${pad(p.dob_month)}-${pad(p.dob_date)}` : "",
    height: str(p.height),
    marital_status: str(p.marital_status),
    mother_tongue: str(p.mother_tongue),
    religion: str(p.religion),
    caste: str(p.caste),
    education: str(p.education),
    occupation: str(p.occupation),
    monthly_income: str(p.monthly_income),
    state: str(p.state),
    city: str(p.city),
    eating_habits: str(p.eating_habits),
    hobbies: str(p.hobbies),
    personality: str(p.personality),
    about_me: str(p.about_me),
    daily_routine: str(p.daily_routine),
    partner_expectations: str(p.partner_expectations),
  };
}

export type Mine = { profile: Profile; photo?: string; demo: boolean };

export function readMine(): Mine {
  const base = fromOnboarding();
  const edits = readJson<Partial<Profile>>(EDITS_KEY, {});
  let photo: string | undefined;
  try {
    photo = sessionStorage.getItem(PHOTO_KEY) || undefined; // set by the photo page
  } catch {}
  return {
    profile: { ...(base ?? DEMO_PROFILE), ...edits },
    photo: photo && (photo.startsWith("data:") ? photo : `data:image/jpeg;base64,${photo}`),
    demo: !base,
  };
}

/** Save one or more edited values (only the changed ones are kept). */
export function saveEdits(change: Partial<Profile>) {
  const edits = readJson<Partial<Profile>>(EDITS_KEY, {});
  sessionStorage.setItem(EDITS_KEY, JSON.stringify({ ...edits, ...change }));
}


export function ageOf(dob: string): number | undefined {
  const [y, m, d] = dob.split("-").map(Number);
  if (!y || !m || !d) return undefined;
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age > 0 && age < 120 ? age : undefined;
}

/** How a value reads in a row: dates as "14 Aug 1997". */
export function display(key: FieldKey, value: string): string {
  if (key === "dob" && value) {
    const d = new Date(`${value}T00:00:00`);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }
  return value;
}

/**
 * The user's own gender, from a Menu edit or else the registration answers;
 * null when neither is known on this device (the demo profile does not count).
 */
export function myGender(): "male" | "female" | null {
  let g = "";
  try {
    g = str(readJson<Partial<Profile>>(EDITS_KEY, {}).gender) || str(fromOnboarding()?.gender);
  } catch {}
  g = g.toLowerCase();
  return g === "male" || g === "female" ? g : null;
}
