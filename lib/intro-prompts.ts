import type { IntroProfile } from "./intro-profile";

// ─────────────────────────────────────────────────────────────────────────────
// Guided selfie intro: the single place to change prompts.
//
//   RECORDING_CONFIG   timing (prompt duration, countdown); total length follows
//   PROMPT_ORDER       which prompts run, in which order
//   PROMPTS            per-prompt copy for each language + personalisation rule
//
// Examples are speaking cues, not lines to read out. Each one stays short enough
// to say in about three seconds. When an answer is missing, the prompt shows a
// gentle hint instead of an example; personal details are never invented.
//
// Sensitive answers (income, caste, religion, marital status, children) are
// not available to these rules at all: see lib/intro-profile.ts.
// ─────────────────────────────────────────────────────────────────────────────

export const RECORDING_CONFIG = {
  /** How long each prompt stays on screen. Configurable. */
  promptDurationMs: 3000,
  /** Longest recording. The topics take 30 s; after that a closing message stays until the user finishes. */
  maxDurationMs: 120000,
  /** 3, 2, 1 before recording starts. */
  countdownSeconds: 3,
} as const;

export type IntroLanguage = "en" | "ta" | "ta-en";

export const LANGUAGE_OPTIONS: { value: IntroLanguage; label: string; lang: string }[] = [
  { value: "en", label: "English", lang: "en" },
  { value: "ta", label: "தமிழ்", lang: "ta" },
  { value: "ta-en", label: "Tanglish", lang: "en" },
];

export type PromptId =
  | "more"
  | "intro"
  | "location"
  | "background"
  | "education"
  | "profession"
  | "lifestyle"
  | "daily"
  | "interests"
  | "personality"
  | "partner";

export const PROMPT_ORDER: Exclude<PromptId, "more">[] = [
  "intro",
  "location",
  "background",
  "education",
  "profession",
  "lifestyle",
  "daily",
  "interests",
  "personality",
  "partner",
];

/** What the recording screen shows for one prompt. */
export type IntroPrompt = {
  id: PromptId;
  topic: string;
  question: string;
  /** Personalised cue built from the user's answers. */
  example?: string;
  /** The last message: no timer, stays until the user finishes or time runs out. */
  closing?: boolean;
  /** Shown instead of an example when the answer is missing. */
  hint: string;
};

type Copy = { topic: string; question: string; hint: string };
type PerLanguage<T> = Record<IntroLanguage, T>;

type PromptDef = {
  copy: PerLanguage<Copy>;
  /** Replaces the copy for some profiles (e.g. "Not Working"). */
  variant?: (p: IntroProfile) => PerLanguage<Copy> | undefined;
  example: (p: IntroProfile, lang: IntroLanguage) => string | undefined;
};

// ── helpers ─────────────────────────────────────────────────────────────────

const pick = <T,>(m: PerLanguage<T>, lang: IntroLanguage) => m[lang];

/** Tamil script present? */
const hasTamil = (s: string) => /[஀-௿]/.test(s);

/**
 * A short, meaning-preserving phrase from a free-text answer: its first
 * sentence, or that sentence's first clause when the sentence is long.
 * Returns undefined rather than cutting a clause in half.
 */
export function concisePhrase(value: string | undefined, maxWords = 9): string | undefined {
  const first = value?.split(/(?<=[.!?।])\s+|\n+/)[0]?.trim();
  if (!first) return undefined;
  const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
  if (words(first) <= maxWords) return first;
  const clause = first.split(/[,;:]\s+|\s+[–—-]\s+/)[0]?.trim();
  if (clause && words(clause) >= 3 && words(clause) <= maxWords) return `${clause}…`;
  return undefined;
}

/** "A and B" / "A, B" in each language. */
function pair(items: string[], lang: IntroLanguage): string {
  const [a, b] = items;
  if (!b) return a;
  return lang === "en" ? `${a} and ${b}` : `${a}, ${b}`;
}

const article = (word: string) => (/^(?:[aeiou]|honest|hour)/i.test(word) ? "an" : "a");

// Mother tongues and cities in Tamil script; anything not listed keeps its English name.
const TA_NAMES: Record<string, string> = {
  Tamil: "தமிழ்",
  Telugu: "தெலுங்கு",
  Malayalam: "மலையாளம்",
  Kannada: "கன்னடம்",
  Hindi: "இந்தி",
  Marathi: "மராத்தி",
  Bengali: "வங்காளம்",
  Gujarati: "குஜராத்தி",
  Punjabi: "பஞ்சாபி",
  Urdu: "உருது",
  Chennai: "சென்னை",
  Coimbatore: "கோயம்புத்தூர்",
  Madurai: "மதுரை",
  Salem: "சேலம்",
  Trichy: "திருச்சி",
  Bengaluru: "பெங்களூரு",
  Mysuru: "மைசூரு",
  Mangaluru: "மங்களூரு",
  Kochi: "கொச்சி",
  Thiruvananthapuram: "திருவனந்தபுரம்",
  Kozhikode: "கோழிக்கோடு",
  Visakhapatnam: "விசாகப்பட்டினம்",
  Vijayawada: "விஜயவாடா",
  Guntur: "குண்டூர்",
  Hyderabad: "ஹைதராபாத்",
  Warangal: "வாரங்கல்",
  Karimnagar: "கரீம்நகர்",
  Mumbai: "மும்பை",
  Pune: "புனே",
  Nagpur: "நாக்பூர்",
  Ahmedabad: "அகமதாபாத்",
  Surat: "சூரத்",
  Vadodara: "வதோதரா",
  Kolkata: "கொல்கத்தா",
  Howrah: "ஹவுரா",
  Darjeeling: "டார்ஜிலிங்",
};
const ta = (name: string) => TA_NAMES[name] ?? name;

// Hobby and personality options offered on register/3 (app/register/3/about-fields.tsx).
const HOBBY_TA: Record<string, string> = {
  Cricket: "கிரிக்கெட்",
  Music: "இசை",
  Cooking: "சமையல்",
  Travel: "பயணம்",
  Reading: "புத்தகம் படிக்கிறது",
  Movies: "சினிமா",
  Fitness: "ஃபிட்னஸ்",
  Yoga: "யோகா",
  Dance: "நடனம்",
  Singing: "பாட்டு",
  Photography: "போட்டோகிராபி",
  Gardening: "தோட்டவேலை",
  Painting: "ஓவியம்",
  Gaming: "கேமிங்",
};

// en: adjective used in "I'm a ___ person"; ta: Tamil adjective; tanglish: word used in "Naan ___ type".
const TRAIT: Record<string, { en: string; ta: string; tanglish: string }> = {
  Calm: { en: "calm", ta: "அமைதியான", tanglish: "calm" },
  Caring: { en: "caring", ta: "அக்கறையான", tanglish: "caring" },
  Honest: { en: "honest", ta: "நேர்மையான", tanglish: "honest" },
  Funny: { en: "fun-loving", ta: "ஜாலியான", tanglish: "jolly" },
  Friendly: { en: "friendly", ta: "நட்பான", tanglish: "friendly" },
  Ambitious: { en: "ambitious", ta: "லட்சியமுள்ள", tanglish: "ambitious" },
  "Family-oriented": { en: "family-oriented", ta: "குடும்பப் பாசமுள்ள", tanglish: "family-oriented" },
  Patient: { en: "patient", ta: "பொறுமையான", tanglish: "patient" },
  Responsible: { en: "responsible", ta: "பொறுப்பான", tanglish: "responsible" },
  Optimistic: { en: "positive", ta: "நம்பிக்கையான", tanglish: "positive" },
  Adventurous: { en: "adventurous", ta: "புதுசா முயற்சி பண்ணுற", tanglish: "adventurous" },
  Introvert: { en: "thoughtful", ta: "அதிகம் பேசாத", tanglish: "konjam introvert" },
  Extrovert: { en: "outgoing", ta: "கலகலப்பா பழகுற", tanglish: "outgoing" },
};

// The quick-add sentences on register/3 → natural Tamil / Tanglish equivalents.
// Answers typed freely in English stay English for "en" and "ta-en".
const ROUTINE: Record<string, { ta: string; tanglish: string }> = {
  "I wake up early, around 6 AM.": { ta: "காலையில 6 மணிக்கே எழுந்துடுவேன்.", tanglish: "Kaalaila 6 manikke ezhundhuduven." },
  "I start my day with yoga or a walk.": { ta: "யோகா இல்லனா வாக்கிங்கோட நாள் தொடங்கும்.", tanglish: "Yoga illana walking-oda day start aagum." },
  "I work 9 to 6 on weekdays.": { ta: "வார நாட்கள்ல 9 to 6 வேலை.", tanglish: "Weekdays-la 9 to 6 velai." },
  "I spend my evenings with family.": { ta: "சாயங்காலம் குடும்பத்தோட இருப்பேன்.", tanglish: "Evening-la family kooda iruppen." },
  "I hit the gym after work.": { ta: "வேலை முடிஞ்சதும் ஜிம் போவேன்.", tanglish: "Velai mudinjadhum gym poven." },
  "I cook dinner at home.": { ta: "ராத்திரி சாப்பாடு நானே சமைப்பேன்.", tanglish: "Night dinner naane samaippen." },
  "I read a little before bed.": { ta: "தூங்கறதுக்கு முன்னாடி கொஞ்சம் படிப்பேன்.", tanglish: "Thoongaradhukku munnadi konjam padippen." },
  "Weekends are for friends and outings.": { ta: "வீக்கெண்ட்ல நண்பர்களோட வெளியே போவேன்.", tanglish: "Weekend-la friends kooda veliya poven." },
};

const PARTNER: Record<string, { ta: string; tanglish: string }> = {
  "Someone kind and understanding.": { ta: "அன்பும் புரிதலும் உள்ளவரா இருக்கணும்.", tanglish: "Kind-aa, understanding-aa irukkanum." },
  "Someone who respects my family.": { ta: "என் குடும்பத்தை மதிக்கிறவரா இருக்கணும்.", tanglish: "En family-ya respect pannanum." },
  "Someone honest and loyal.": { ta: "நேர்மையானவரா, உண்மையானவரா இருக்கணும்.", tanglish: "Honest-aa, loyal-aa irukkanum." },
  "Someone with a good sense of humour.": { ta: "நல்ல நகைச்சுவை உணர்வு இருக்கணும்.", tanglish: "Nalla sense of humour irukkanum." },
  "Someone who is career-oriented.": { ta: "தன் வேலையில அக்கறை உள்ளவரா இருக்கணும்.", tanglish: "Career-la focus irukkanum." },
  "Someone who shares household responsibilities.": { ta: "வீட்டு வேலைகளை சேர்ந்து பகிர்ந்துக்கணும்.", tanglish: "Veetu velaigala serndhu share pannanum." },
  "Someone who loves to travel.": { ta: "பயணம் பிடிச்சவரா இருக்கணும்.", tanglish: "Travel pidichavanga-aa irukkanum." },
  "Someone from a similar cultural background.": { ta: "நம்ம மாதிரி கலாச்சாரப் பின்னணி இருந்தா நல்லது.", tanglish: "Similar background-aa irundha nalladhu." },
};

/**
 * Free-text answer → cue. Uses the Tamil/Tanglish version of the first
 * quick-add sentence found; otherwise a concise phrase of the user's own words
 * (for Tamil only when they wrote in Tamil).
 */
function fromFreeText(
  value: string | undefined,
  known: Record<string, { ta: string; tanglish: string }>,
  lang: IntroLanguage,
): string | undefined {
  if (!value) return undefined;
  if (lang !== "en") {
    const hit = Object.keys(known).find((sentence) => value.includes(sentence));
    if (hit) return lang === "ta" ? known[hit].ta : known[hit].tanglish;
    if (lang === "ta" && !hasTamil(value)) return undefined;
  }
  return concisePhrase(value);
}

const JOB: Record<string, PerLanguage<string>> = {
  "Software Professional": { en: "I work as a software professional.", ta: "நான் சாஃப்ட்வேர் துறையில வேலை பார்க்கறேன்.", "ta-en": "Naan software field-la work panren." },
  Teacher: { en: "I work as a teacher.", ta: "நான் ஆசிரியரா இருக்கேன்.", "ta-en": "Naan teacher-aa irukken." },
  Doctor: { en: "I work as a doctor.", ta: "நான் டாக்டரா இருக்கேன்.", "ta-en": "Naan doctor-aa irukken." },
  Accountant: { en: "I work as an accountant.", ta: "நான் அக்கவுண்டன்டா வேலை பார்க்கறேன்.", "ta-en": "Naan accountant-aa work panren." },
  "Business Owner": { en: "I run my own business.", ta: "நான் சொந்தமா பிசினஸ் பண்றேன்.", "ta-en": "Naan sondhamaa business panren." },
  "Government Employee": { en: "I work in a government job.", ta: "நான் அரசு வேலையில இருக்கேன்.", "ta-en": "Naan government job-la irukken." },
  Farmer: { en: "I'm a farmer.", ta: "நான் விவசாயம் பண்றேன்.", "ta-en": "Naan vivasaayam panren." },
};

// ── prompts ─────────────────────────────────────────────────────────────────

export const PROMPTS: Record<Exclude<PromptId, "more">, PromptDef> = {
  intro: {
    copy: {
      en: { topic: "Introduction", question: "Introduce yourself", hint: "Say hello, your name and your age." },
      ta: { topic: "அறிமுகம்", question: "உங்களை அறிமுகப்படுத்துங்க", hint: "வணக்கம் சொல்லி, உங்க பெயர், வயசு சொல்லுங்க." },
      "ta-en": { topic: "Intro", question: "Ungala introduce pannunga", hint: "Hi sollitu, unga per, vayasu sollunga." },
    },
    example: ({ name, age }, lang) => {
      if (!name) return undefined;
      if (lang === "ta") return age ? `வணக்கம், நான் ${name}. எனக்கு ${age} வயசு.` : `வணக்கம், நான் ${name}.`;
      if (lang === "ta-en") return age ? `Hi, naan ${name}. Enakku ${age} vayasu.` : `Hi, naan ${name}.`;
      return age ? `Hi, I'm ${name}, and I'm ${age} years old.` : `Hi, I'm ${name}.`;
    },
  },

  location: {
    copy: {
      en: { topic: "Location", question: "Where are you from?", hint: "Your home town, and where you live now." },
      ta: { topic: "ஊர்", question: "உங்க சொந்த ஊர் எது?", hint: "சொந்த ஊர், இப்போ இருக்கிற ஊர் சொல்லுங்க." },
      "ta-en": { topic: "Ooru", question: "Unga sondha ooru edhu?", hint: "Sondha ooru, ippo irukka ooru sollunga." },
    },
    example: ({ homeTown, currentCity }, lang) => {
      if (!homeTown) return undefined;
      const living = currentCity && currentCity !== homeTown ? currentCity : undefined;
      if (lang === "ta")
        return living
          ? `சொந்த ஊர் ${ta(homeTown)}, இப்போ ${ta(living)}ல இருக்கேன்.`
          : `என் சொந்த ஊர் ${ta(homeTown)}.`;
      if (lang === "ta-en")
        return living ? `Sondha ooru ${homeTown}, ippo ${living}-la irukken.` : `En sondha ooru ${homeTown}.`;
      return living ? `I'm from ${homeTown}, living in ${living}.` : `I'm from ${homeTown}.`;
    },
  },

  background: {
    copy: {
      en: { topic: "Background", question: "Tell us a little about your background", hint: "Your mother tongue, or the family you grew up in." },
      ta: { topic: "பின்னணி", question: "உங்க பின்னணி பத்தி கொஞ்சம் சொல்லுங்க", hint: "தாய்மொழி, நீங்க வளர்ந்த குடும்பம் பத்தி சொல்லலாம்." },
      "ta-en": { topic: "Background", question: "Unga background pathi konjam sollunga", hint: "Thaai mozhi, unga family pathi sollalaam." },
    },
    example: ({ motherTongue }, lang) => {
      if (!motherTongue) return undefined;
      if (lang === "ta") return `என் தாய்மொழி ${ta(motherTongue)}.`;
      if (lang === "ta-en") return `En thaai mozhi ${motherTongue}.`;
      return `My mother tongue is ${motherTongue}.`;
    },
  },

  education: {
    copy: {
      en: { topic: "Education", question: "What have you studied?", hint: "Your highest degree, or what you studied." },
      ta: { topic: "படிப்பு", question: "நீங்க என்ன படிச்சிருக்கீங்க?", hint: "நீங்க முடிச்ச படிப்பை சொல்லுங்க." },
      "ta-en": { topic: "Padippu", question: "Neenga enna padichirukeenga?", hint: "Neenga mudicha degree sollunga." },
    },
    example: ({ education }, lang) => {
      if (!education) return undefined;
      if (lang === "ta") return `நான் ${education} முடிச்சிருக்கேன்.`;
      if (lang === "ta-en") return `Naan ${education} mudichirukken.`;
      // Degree abbreviations keep their case; plain words read naturally in lower case.
      const label = /^(High School|Diploma|Doctorate)$/.test(education) ? education.toLowerCase() : education;
      return `I've completed my ${label}.`;
    },
  },

  profession: {
    copy: {
      en: { topic: "Profession", question: "What do you do?", hint: "Your work, and what you like about it." },
      ta: { topic: "வேலை", question: "நீங்க என்ன வேலை பார்க்கறீங்க?", hint: "உங்க வேலை, அதுல பிடிச்சது சொல்லுங்க." },
      "ta-en": { topic: "Velai", question: "Neenga enna velai paakkureenga?", hint: "Unga velai, adhula pidichadhu sollunga." },
    },
    // Not working: ask about the present without implying a gap.
    variant: (p) =>
      p.notWorking
        ? {
            en: { topic: "These days", question: "What are you focusing on right now?", hint: "Something you're learning, planning or enjoying." },
            ta: { topic: "இப்போது", question: "இப்போ எதுல கவனம் செலுத்துறீங்க?", hint: "கத்துக்கறது, திட்டமிடறது, எதுவானாலும் சொல்லலாம்." },
            "ta-en": { topic: "Ippo", question: "Ippo edhula focus panreenga?", hint: "Kathukkuradhu, plan panradhu, edhuvaanaalum sollalaam." },
          }
        : undefined,
    example: ({ occupation, notWorking }, lang) => {
      if (notWorking || !occupation) return undefined;
      return JOB[occupation]?.[lang] ?? (lang === "en" ? `I work as ${article(occupation)} ${occupation.toLowerCase()}.` : undefined);
    },
  },

  lifestyle: {
    copy: {
      en: { topic: "Lifestyle", question: "Tell us about your lifestyle", hint: "Your food habits, or how you like to live." },
      ta: { topic: "வாழ்க்கை முறை", question: "உங்க வாழ்க்கை முறை பத்தி சொல்லுங்க", hint: "சாப்பாட்டு பழக்கம், உங்க வாழ்க்கை முறை சொல்லுங்க." },
      "ta-en": { topic: "Lifestyle", question: "Unga lifestyle pathi sollunga", hint: "Saappaadu pazhakkam, unga lifestyle sollunga." },
    },
    example: ({ eatingHabit }, lang) => {
      if (!eatingHabit) return undefined;
      const m: Record<NonNullable<IntroProfile["eatingHabit"]>, PerLanguage<string>> = {
        veg: { en: "I'm vegetarian.", ta: "நான் சைவம் சாப்பிடுவேன்.", "ta-en": "Naan pure veg." },
        nonveg: { en: "I'm non-vegetarian.", ta: "நான் அசைவம் சாப்பிடுவேன்.", "ta-en": "Naan non-veg saapiduven." },
        egg: { en: "I'm vegetarian, but I eat eggs.", ta: "நான் சைவம், ஆனா முட்டை சாப்பிடுவேன்.", "ta-en": "Naan veg, aana egg saapiduven." },
      };
      return m[eatingHabit][lang];
    },
  },

  daily: {
    copy: {
      en: { topic: "Daily life", question: "How do you spend your day?", hint: "Your mornings, work hours or evenings." },
      ta: { topic: "தினசரி", question: "உங்க ஒரு நாள் எப்படி போகும்?", hint: "காலை, வேலை நேரம், சாயங்காலம் எப்படி போகும்னு சொல்லுங்க." },
      "ta-en": { topic: "Daily life", question: "Unga oru naal eppadi pogum?", hint: "Kaalai, velai neram, evening eppadi pogum-nu sollunga." },
    },
    example: ({ dailyRoutine }, lang) => fromFreeText(dailyRoutine, ROUTINE, lang),
  },

  interests: {
    copy: {
      en: { topic: "Interests", question: "What do you enjoy doing?", hint: "A hobby or two that makes you happy." },
      ta: { topic: "விருப்பங்கள்", question: "உங்களுக்கு என்ன செய்யப் பிடிக்கும்?", hint: "உங்களுக்கு பிடிச்ச ஒன்னு ரெண்டு விஷயம் சொல்லுங்க." },
      "ta-en": { topic: "Interests", question: "Ungalukku enna panna pidikkum?", hint: "Ungalukku pidicha onnu rendu vishayam sollunga." },
    },
    example: ({ hobbies }, lang) => {
      const two = hobbies.slice(0, 2);
      if (!two.length) return undefined;
      if (lang === "ta") return `எனக்கு ${pair(two.map((h) => HOBBY_TA[h] ?? h), lang)} ரொம்ப பிடிக்கும்.`;
      if (lang === "ta-en") return `Enakku ${pair(two.map((h) => h.toLowerCase()), lang)} romba pidikkum.`;
      return `I enjoy ${pair(two.map((h) => h.toLowerCase()), lang)}.`;
    },
  },

  personality: {
    copy: {
      en: { topic: "Personality", question: "How would you describe yourself?", hint: "Two words your friends would use for you." },
      ta: { topic: "குணம்", question: "நீங்க எப்படிப்பட்டவர்?", hint: "உங்க நண்பர்கள் உங்களை எப்படி சொல்வாங்க?" },
      "ta-en": { topic: "Personality", question: "Neenga eppadi pattavanga?", hint: "Unga friends ungala eppadi solluvaanga?" },
    },
    example: ({ personality }, lang) => {
      const two = personality.slice(0, 2).map((p) => TRAIT[p] ?? { en: p.toLowerCase(), ta: p, tanglish: p.toLowerCase() });
      if (!two.length) return undefined;
      if (lang === "ta") return `நான் ${pair(two.map((t) => t.ta), lang)} ஆள்.`;
      if (lang === "ta-en") return `Naan ${pair(two.map((t) => t.tanglish), lang)} type.`;
      const words = two.map((t) => t.en);
      return `I'm ${article(words[0])} ${words.length > 1 ? `${words[0]}, ${words[1]}` : words[0]} person.`;
    },
  },

  partner: {
    copy: {
      en: { topic: "Partner", question: "What are you looking for in a partner?", hint: "One or two qualities that matter most to you." },
      ta: { topic: "வாழ்க்கைத் துணை", question: "உங்க வாழ்க்கைத் துணை எப்படி இருக்கணும்?", hint: "உங்களுக்கு முக்கியமான ஒன்னு ரெண்டு குணம் சொல்லுங்க." },
      "ta-en": { topic: "Partner", question: "Unga life partner eppadi irukkanum?", hint: "Ungalukku mukkiyamaana onnu rendu gunam sollunga." },
    },
    example: ({ partnerExpectations }, lang) => fromFreeText(partnerExpectations, PARTNER, lang),
  },
};

const CLOSING: PerLanguage<Copy> = {
  en: { topic: "Almost done", question: "Anything else you'd like to share?", hint: "Say whatever you like, then tap Finish." },
  ta: { topic: "கிட்டத்தட்ட முடிஞ்சுது", question: "வேற ஏதாவது சொல்ல விரும்புறீங்களா?", hint: "உங்களுக்கு தோணுறதை சொல்லிட்டு, Finish தட்டுங்க." },
  "ta-en": { topic: "Almost done", question: "Vera edhavadhu solla virumbureengala?", hint: "Thonradha sollitu, Finish tap pannunga." },
};

/** The topic sequence for one user in one language, then the closing message. */
export function buildIntroPrompts(profile: IntroProfile, lang: IntroLanguage): IntroPrompt[] {
  const timed = PROMPT_ORDER.map((id) => {
    const def = PROMPTS[id];
    const copy = pick(def.variant?.(profile) ?? def.copy, lang);
    return { id, ...copy, example: def.example(profile, lang) };
  });
  return [...timed, { id: "more" as const, ...CLOSING[lang], closing: true }];
}

/** Small UI strings that sit next to the prompts, in the prompt language. */
export const PROMPT_UI: PerLanguage<{ tryLabel: string }> = {
  en: { tryLabel: "You could say" },
  ta: { tryLabel: "இப்படி சொல்லலாம்" },
  "ta-en": { tryLabel: "Ippadi sollalaam" },
};
