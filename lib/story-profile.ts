import { ageOf } from "./age-of";
import { getCastes, getCityGroups, getRefData } from "./ref-data";
import type { RefItem } from "./ref-types";

// Turns the answers saved by register/1 and register/2 (sessionStorage
// "jodii:p1" / "jodii:p2", which hold catalog IDs) into the profile format
// that app/animation.html understands. Only fields the user actually filled
// are sent; the animation keeps its own defaults for everything else.

type Answers = Record<string, string | undefined>;

const EDU_KEY: Record<string, string> = {
  "High School": "school",
  Diploma: "diploma",
  "B.E / B.Tech": "eng",
  "B.Com": "bcom",
  "B.Sc": "bsc",
  MBA: "mba",
  "M.E / M.Tech": "metech",
  "M.Sc": "msc",
  Doctorate: "phd",
};

const JOB_KEY: Record<string, string> = {
  "Software Professional": "eng",
  Teacher: "tch",
  Doctor: "doc",
  Accountant: "acct",
  "Business Owner": "biz",
  "Government Employee": "gov",
  Farmer: "farmer",
  "Not Working": "none",
};

const FOOD_KEY: Record<string, string> = {
  Vegetarian: "veg",
  "Non-Vegetarian": "nonveg",
  Eggetarian: "egg",
};

const flat = (groups: { items: RefItem[] }[]) => groups.flatMap((g) => g.items);

function nameOf(items: RefItem[], id: string | undefined): string | undefined {
  if (id == null || id === "") return undefined;
  return items.find((i) => String(i.id) === String(id))?.name;
}

function cityName(stateId: string | undefined, cityId: string | undefined) {
  if (!stateId) return undefined;
  return nameOf(flat(getCityGroups(Number(stateId))), cityId);
}

// Skin tone and avatar ("0"–"4") come from register/1 (older sessions kept
// the avatar on register/3).
export function buildStoryProfile(p1: Answers, p2: Answers, p3: Answers = {}): Record<string, unknown> {
  const ref = getRefData();
  // Gender only once it is known (picked, or decided by "profile for"); until
  // then the live preview shows both a man and a woman.
  const known = p1.gender === "0" || p1.gender === "1";
  const g = !known ? undefined : p1.gender === "0" ? "f" : "m";

  const city = cityName(p2.state, p2.city);
  const homeTown = p2.home_same_as_current === "no" ? cityName(p2.home_state, p2.home_city) : undefined;
  const education = nameOf(ref.educations, p2.education);
  const occupation = nameOf(ref.occupations, p2.occupation);
  const food = nameOf(ref.eatingHabits, p2.eating_habits);

  const profile: Record<string, unknown> = {
    name: p1.name?.trim(),
    g,
    outfit: g === undefined ? undefined : g === "f" ? 0 : 1,
    skin: p1.skin ? Number(p1.skin) : undefined,
    // "dog,cat" -> ["dog", "cat"]; always sent so the sample's pet never shows
    pets: (p1.pets ?? "").split(",").map((v) => v.trim()).filter(Boolean),
    // houses and vehicles owned (register/2's last question), same format
    // "none" (No property / No vehicle) is not shown in the video
    own: (p2.houses ?? "").split(",").map((v) => v.trim()).filter((v) => v && v !== "none"),
    veh: (p2.vehicles ?? "").split(",").map((v) => v.trim()).filter((v) => v && v !== "none"),
    av: (p1.avatar ?? p3.avatar) ? Number(p1.avatar ?? p3.avatar) : undefined,
    age: ageOf(p1),
    // date of birth parts, for the live preview's calendar (each shows as soon as it is picked)
    dd: Number(p1.dob_date) || undefined,
    mm: Number(p1.dob_month) || undefined,
    yy: Number(p1.dob_year) || undefined,
    pfor: nameOf(ref.profileCreatedBy, p1.profile_for),
    mar: nameOf(ref.maritalStatuses, p1.marital_status),
    kids: p1.num_children ? Number(p1.num_children) : 0,
    bro: p1.brothers !== undefined && p1.brothers !== "" ? Number(p1.brothers) : undefined,
    sis: p1.sisters !== undefined && p1.sisters !== "" ? Number(p1.sisters) : undefined,
    height: nameOf(flat(ref.heightGroups), p1.height),
    mt: nameOf(flat(ref.motherTongueGroups), p1.mother_tongue),
    rel: nameOf(flat(ref.religionGroups), p1.religion),
    caste: p1.religion ? nameOf(getCastes(Number(p1.religion)), p1.caste) : undefined,
    edu: education ? EDU_KEY[education] : undefined,
    job: occupation ? JOB_KEY[occupation] : undefined,
    inc: nameOf(ref.incomes, p2.monthly_income),
    state: nameOf(flat(ref.stateGroups), p2.state),
    city,
    food: food ? FOOD_KEY[food] : undefined,
    natName: homeTown,
    nat: homeTown ? "town" : undefined,
  };

  // Drop anything the user did not answer so the animation's defaults apply.
  return Object.fromEntries(Object.entries(profile).filter(([, v]) => v !== undefined && v !== ""));
}
