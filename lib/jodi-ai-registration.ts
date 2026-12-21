// Reads what the user already filled on register/1 and register/2 (the same
// answers later sent to /api/onboarding) so Jodi AI can show them and read them
// back once, instead of asking again. Browser only (sessionStorage).

import { ageOf } from "./age-of";
import { getCastes, getCityGroups, getRefData } from "./ref-data";
import type { RefItem } from "./ref-types";

import { relationForms, type Who } from "./jodi-ai-questions";

type Answers = Record<string, string | undefined>;
export type Detail = { label: string; value: string };
export type Registration = { who: Who; details: Detail[]; recap: string };

const flat = (groups: { items: RefItem[] }[]) => groups.flatMap((g) => g.items);
const nameOf = (items: RefItem[], id: string | undefined) =>
  id == null || id === "" ? undefined : items.find((i) => String(i.id) === String(id))?.name;

function read(key: string): Answers {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "{}") as Answers;
  } catch {
    return {};
  }
}

const FOOD_TA: Record<string, string> = {
  Vegetarian: "சைவம்",
  "Non-Vegetarian": "அசைவம்",
  Eggetarian: "முட்டை மட்டும் சாப்பிடுவாங்க",
};

export function readRegistration(): Registration {
  const p1 = read("jodii:p1");
  const p2 = read("jodii:p2");
  const ref = getRefData();

  const profileFor = nameOf(ref.profileCreatedBy, p1.profile_for);
  const isSelf = !profileFor || profileFor === "Myself";
  const name = (p1.name ?? "").trim();
  const age = ageOf(p1)?.toString();
  const height = nameOf(flat(ref.heightGroups), p1.height);
  const marital = nameOf(ref.maritalStatuses, p1.marital_status);
  const motherTongue = nameOf(flat(ref.motherTongueGroups), p1.mother_tongue);
  const religion = nameOf(flat(ref.religionGroups), p1.religion);
  const caste = p1.religion ? nameOf(getCastes(Number(p1.religion)), p1.caste) : undefined;
  const education = nameOf(ref.educations, p2.education);
  const job = nameOf(ref.occupations, p2.occupation);
  const income = nameOf(ref.incomes, p2.monthly_income);
  const city = p2.state ? nameOf(flat(getCityGroups(Number(p2.state))), p2.city) : undefined;
  const food = nameOf(ref.eatingHabits, p2.eating_habits);

  const details: Detail[] = (
    [
      ["Profile for", profileFor],
      ["Name", name],
      ["Age", age && `${age} yrs`],
      ["Height", height],
      ["Marital status", marital],
      ["Mother tongue", motherTongue],
      ["Religion", [religion, caste].filter(Boolean).join(", ")],
      ["Education", education],
      ["Job", job],
      ["Income", income],
      ["City", city],
      ["Food", food],
    ] as [string, string | undefined][]
  )
    .filter(([, v]) => v)
    .map(([label, value]) => ({ label, value: value! }));

  // Spoken read-back, in the same friendly spoken Tamil as the questions.
  const you = isSelf
    ? { study: "படிச்சிருக்கீங்க", work: "வேலை பாக்குறீங்க", live: "இருக்கீங்க" }
    : { study: "படிச்சிருக்காங்க", work: "வேலை பாக்குறாங்க", live: "இருக்காங்க" };
  const who: Who = { name, isSelf, relation: profileFor };
  const parts = [
    [isSelf ? name : [relationForms(who).nom, name].filter(Boolean).join(" "), age && `${age} வயசு`]
      .filter(Boolean)
      .join(", "),
    [religion, caste].filter(Boolean).join(", "),
    education && `${education} ${you.study}`,
    job && job !== "Not Working" && `${job}-ஆ ${you.work}`,
    city && `இப்போ ${city}-ல ${you.live}`,
    food && FOOD_TA[food],
  ].filter(Boolean);

  const recap = parts.length
    ? `முதல்ல நீங்க கொடுத்த விவரங்களை ஒரு தடவை சொல்றேன். ${parts.join(". ")}. எல்லாம் சூப்பரா இருக்கு!`
    : "";

  return { who, details, recap };
}
