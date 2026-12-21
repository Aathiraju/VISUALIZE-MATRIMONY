import { getStoryStyle } from "./story-style";

// Builds the body for POST /api/onboarding (v2 schema). Exactly these params:
//
//   profile_for, name, gender, marital_status, num_children,
//   dob_date, dob_month (1-12), dob_year, height, mother_tongue, religion,
//   caste, sub_caste, gothram, education, occupation, monthly_income,
//   country, state, city, eating_habits,
//   home_same_as_current, home_state, home_city   (home = current state/city)
//   about_me, daily_routine, hobbies[], personality[], partner_expectations,
//   summary [{q, a}]                               (Jodi AI conversation)
//   narration_language, skin, avatar, outfit, film_style,
//   film_format                                    ("2d" / "3d", picked on the intro-style sheet)
//   photo                                          (base64 JPEG from the photo page)
//
// Steps 1 and 2 are read from their readable copies (dropdown names, e.g.
// "Chennai", saved by StepForm); dob from the raw answers; skin and avatar are sent as 1.
// The About-you fields and the summary come from Jodi AI ("jodii:jodi-ai"),
// falling back to register/3's answers.

/** The profile picture (plain base64 JPEG), saved by the photo page. */
export const PHOTO_KEY = "jodii:photo";

type Bag = Record<string, string | undefined>;
type Payload = Record<string, unknown>;

function read(key: string): Bag {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "{}") as Bag;
  } catch {
    return {};
  }
}

/** "Cricket, Yoga, Chess" (pills) -> ["Cricket", "Yoga", "Chess"] */
function toList(value: string | undefined): string[] {
  return (value ?? "").split(",").map((v) => v.trim()).filter(Boolean);
}

const num = (v: string | undefined) => (v == null || v === "" || Number.isNaN(Number(v)) ? undefined : Number(v));
const text = (v: string | undefined) => (v ?? "").trim() || undefined;

type JodiAi = {
  conversation?: { q?: string; a?: string }[];
  about_me?: string;
  daily_routine?: string;
  hobbies?: string[];
  personality?: string[];
  partner_expectations?: string;
};

function readJodi(): JodiAi {
  try {
    return JSON.parse(sessionStorage.getItem("jodii:jodi-ai") ?? "{}") as JodiAi;
  } catch {
    return {};
  }
}

const list = (v: string[] | undefined) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);

function readPhoto(): string | undefined {
  try {
    return sessionStorage.getItem(PHOTO_KEY) || undefined;
  } catch {
    return undefined;
  }
}

// `p3` is the About-you answers being submitted right now.
export function buildOnboardingPayload(p3: Bag): Payload {
  const p1 = read("jodii:p1:readable");
  const p2 = read("jodii:p2:readable");
  const raw1 = read("jodii:p1");
  const jodi = readJodi();
  // gender: "1" male / "0" female in the raw answers
  const female = raw1.gender === "0";
  const gender = raw1.gender === "1" ? "male" : female ? "female" : text(p1.gender)?.toLowerCase();
  const state = text(p2.state);
  const city = text(p2.city);
  const hobbies = list(jodi.hobbies);
  const personality = list(jodi.personality);

  const payload: Payload = {
    profile_for: text(p1.profile_for) ?? "Myself",
    name: text(p1.name),
    gender,
    marital_status: text(p1.marital_status),
    // only asked when not "Never Married"
    num_children: text(p1.num_children) ?? "0",
    dob_date: num(raw1.dob_date),
    dob_month: num(raw1.dob_month), // 1-12
    dob_year: num(raw1.dob_year),
    height: text(p1.height),
    mother_tongue: text(p1.mother_tongue),
    religion: text(p1.religion),
    caste: text(p1.caste),
    sub_caste: text(p1.sub_caste) ?? "", // not asked any more
    gothram: text(p1.gothram) ?? "", // not asked any more
    education: text(p2.education),
    occupation: text(p2.occupation),
    monthly_income: text(p2.monthly_income),
    country: text(p2.country) ?? "India",
    state,
    city,
    eating_habits: text(p2.eating_habits),
    home_same_as_current: "yes",
    home_state: state,
    home_city: city,
    about_me: text(jodi.about_me) ?? text(p3.about_me),
    daily_routine: text(jodi.daily_routine) ?? text(p3.daily_routine),
    hobbies: hobbies.length ? hobbies : toList(p3.hobbies),
    personality: personality.length ? personality : toList(p3.personality),
    partner_expectations: text(jodi.partner_expectations) ?? text(p3.partner_expectations),
    summary: (jodi.conversation ?? [])
      .map((t) => ({ q: (t.q ?? "").trim(), a: (t.a ?? "").trim() }))
      .filter((t) => t.q || t.a),
    narration_language: text(p3.narration_language),
    // always 1 for now
    skin: 1,
    avatar: 1,
    // the outfit the story video dresses them in: 0 for a bride, 1 for a groom
    outfit: gender === undefined ? undefined : female ? 0 : 1,
    film_style: "classic",
    // which pipeline makes the video: the 2D / 3D pick from the intro-style sheet
    film_format: getStoryStyle(),
    photo: readPhoto(),
  };
  // leave out anything not answered
  return Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined));
}
