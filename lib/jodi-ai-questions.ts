// What Jodi AI asks. Registration pages 1-2 already collect name, age, city,
// religion, education, job etc., so Jodi only asks the "About you" part
// (register/3) as a friendly chat, then fills that page for the user to review.
//
// Written in spoken Tamil (பேச்சுத் தமிழ்), the way a friendly relative would
// ask, still polite with "ங்க". Formal written Tamil sounds robotic when
// spoken. The text is fixed so every family hears the same respectful wording;
// the model only understands the answer and reacts.

import { HOBBIES, PERSONALITY } from "@/lib/about-options";

export type JodiQuestion = {
  field: string;
  label: string; // English label for the summary card
  // Asked when the profile is for someone else. {nom} / {dat} / {gen} become
  // that relation in Tamil, e.g. Son: "உங்க பையன்" / "உங்க பையனுக்கு" / "உங்க பையனோட".
  ta: string;
  self?: string; // asked when the profile is for the user ("நீங்க")
  hint: string; // what the model should pull out of the answer
  react?: string; // how Jodi should react to the answer, like a friend would
  // Ask ONE related follow-up built from the answer (model writes it). The
  // text says what to ask about. Its answer is saved as `${field}More`.
  followUp?: string;
  // Rewrite the question from earlier answers before asking it (model writes it).
  personalize?: string;
  // Skip this question if an earlier answer already clearly answered it
  // (e.g. "I wake up at 5 and go to the gym" answers exercise).
  skipIfAnswered?: boolean;
};

// Who the profile is for and their name, from register/1. `relation` is the
// "Creating profile for" answer: Myself, Son, Daughter, Brother, Sister,
// Friend or Relative.
export type Who = { name: string; isSelf: boolean; relation?: string };

// How to say "your son" etc. in spoken Tamil, in the three forms the
// questions need: nominative, dative (-க்கு, "to/for"), genitive (-ஓட, "'s").
type Forms = { nom: string; dat: string; gen: string };
const RELATION_FORMS: Record<string, Forms> = {
  Son: { nom: "உங்க பையன்", dat: "உங்க பையனுக்கு", gen: "உங்க பையனோட" },
  Daughter: { nom: "உங்க பொண்ணு", dat: "உங்க பொண்ணுக்கு", gen: "உங்க பொண்ணோட" },
  Brother: { nom: "உங்க சகோதரர்", dat: "உங்க சகோதரருக்கு", gen: "உங்க சகோதரரோட" },
  Sister: { nom: "உங்க சகோதரி", dat: "உங்க சகோதரிக்கு", gen: "உங்க சகோதரியோட" },
  Friend: { nom: "உங்க ஃப்ரெண்ட்", dat: "உங்க ஃப்ரெண்டுக்கு", gen: "உங்க ஃப்ரெண்டோட" },
  Relative: { nom: "உங்க சொந்தக்காரர்", dat: "உங்க சொந்தக்காரருக்கு", gen: "உங்க சொந்தக்காரரோட" },
};
const SELF_FORMS: Forms = { nom: "நீங்க", dat: "உங்களுக்கு", gen: "உங்க" };
const OTHER_FORMS: Forms = { nom: "அவங்க", dat: "அவங்களுக்கு", gen: "அவங்களோட" };

export function relationForms(who: Who): Forms {
  if (who.isSelf) return SELF_FORMS;
  return RELATION_FORMS[who.relation ?? ""] ?? OTHER_FORMS;
}

// For the model's prompts: who is talking, and how to refer to the person.
export function personNote(who: Who): string {
  if (who.isSelf) return "The user is talking about themselves: use 'நீங்க / உங்க / உங்களுக்கு'.";
  const f = relationForms(who);
  return (
    `The user is filling this in for their ${(who.relation || "family member").toLowerCase()} (the bride/groom). ` +
    `Refer to that person as '${f.nom}' / '${f.dat}' / '${f.gen}' (or 'அவங்க' once already mentioned), never as 'நீங்க'. ` +
    `The future spouse is '${f.dat} வர்ற வாழ்க்கைத் துணை'. Address the user as 'நீங்க' only when asking what they expect.`
  );
}

// "வணக்கம் Karthik! நான் கவிதா, ஜோடி-ல இருந்து பேசுறேன்."
export function jodiGreeting({ name, isSelf }: Who, persona = "ஜோடி"): string {
  const hello = name && isSelf ? `வணக்கம் ${name}!` : "வணக்கம்!";
  return persona === "ஜோடி" ? `${hello} நான் ஜோடி.` : `${hello} நான் ${persona}, ஜோடி-ல இருந்து பேசுறேன்.`;
}

// Said after the read-back of registration details, right before question 1.
export function jodiLetsTalk(who: Who): string {
  return `இப்போ ${relationForms(who).gen} லைஃப்ஸ்டைல் பத்தி கொஞ்சம் ஜாலியா பேசலாம். பட்டன் எதுவும் அழுத்த வேண்டாம், நான் கேட்டதும் பேசுங்க, போதும்!`;
}

// Hands-free: said when Jodi heard nothing after a question.
export const JODI_STILL_LISTENING = "நான் கேட்டுக்கிட்டு தான் இருக்கேன், சொல்லுங்க!";
export const JODI_PAUSED = "சரி, ரெடி ஆனதும் மைக் பட்டனைத் தட்டுங்க. நான் காத்திருக்கேன்!";

export const JODI_OUTRO =
  "ரொம்ப நன்றிங்க! எல்லாத்தையும் நிரப்பிட்டேன். ஒரு தடவை பாத்துட்டு சேவ் பண்ணுங்க!";

// Said when an answer is still unclear after asking once more: keep it and move on.
export const JODI_MOVE_ON = "சரிங்க, பரவாயில்ல! அடுத்த கேள்விக்குப் போகலாம்.";

export const JODI_DIDNT_HEAR = "மன்னிச்சுக்கோங்க, சரியா கேக்கல. இன்னொரு தடவை சொல்லுங்களேன்?";

export const JODI_QUESTIONS: JodiQuestion[] = [
  {
    field: "wakeUp",
    label: "Wakes up at",
    ta: "{nom} காலைல பொதுவா எத்தனை மணிக்கு எழுந்திருப்பாங்க?",
    self: "காலைல பொதுவா எத்தனை மணிக்கு எழுந்திருப்பீங்க?",
    hint: "usual wake-up time, e.g. '5:30 AM'",
    react:
      "Early (before 6:30): praise it, e.g. 'அட, காலைல அஞ்சு மணிக்கேவா? செம்ம டிஸிப்ளின்ங்க!'. " +
      "Late: be playful and kind, never judge, e.g. 'பரவாயில்லங்க, நல்ல தூக்கமும் முக்கியம் தானே!'.",
  },
  {
    field: "weekday",
    label: "Weekdays",
    ta: "திங்கள்ல இருந்து வெள்ளி வரைக்கும் {gen} ஒரு நாள் எப்படி போகும்? காலைல எழுந்ததுல இருந்து நைட் வரைக்கும் சொல்லுங்க!",
    self: "திங்கள்ல இருந்து வெள்ளி வரைக்கும் உங்க ஒரு நாள் எப்படி போகும்? காலைல எழுந்ததுல இருந்து நைட் வரைக்கும் சொல்லுங்க!",
    hint:
      "a short first-person English summary of the weekday routine (max 15 words), " +
      "e.g. 'office 9 to 6, evening walk, dinner with family'",
    react:
      "React to ONE specific thing they said, e.g. 'ஆஃபீஸ் முடிஞ்சதும் வாக்கிங்கா? சூப்பர் பழக்கம்ங்க!', " +
      "'நைட் குடும்பத்தோட சாப்பாடா? ரொம்ப அழகுங்க!'. Busy days: 'அட, ரொம்ப பிஸியான ஆளு தான்!'.",
  },
  {
    field: "exercise",
    label: "Exercise",
    ta: "{dat} எக்ஸர்சைஸ் பண்ற பழக்கம் இருக்கா? ஜிம் போவாங்களா, வீட்லயே பண்ணுவாங்களா, இல்ல வெளியே ரன்னிங், ஜாகிங் போவாங்களா?",
    self: "எக்ஸர்சைஸ் பண்ற பழக்கம் இருக்கா? ஜிம் போவீங்களா, வீட்லயே பண்ணுவீங்களா, இல்ல வெளியே ரன்னிங், ஜாகிங் போவீங்களா?",
    hint: "exercise habit: Gym, Home workout, Running/Jogging, Yoga, Walking, Sports, or None",
    skipIfAnswered: true,
    react:
      "Any habit: appreciate it, e.g. 'ஜிம்மா? சூப்பர், அப்போ ஃபிட்டா இருப்பீங்க!', 'காலைல ஜாகிங்கா? அருமைங்க!'. " +
      "None: be warm, never judge, e.g. 'பரவாயில்லங்க, எல்லாருக்கும் டைம் கிடைக்காது!'.",
  },
  {
    field: "weekend",
    label: "Weekends",
    ta: "சனி, ஞாயிறு லீவு நாள்ல {nom} என்ன பண்ணுவாங்க? வீட்லயே ரெஸ்ட்டா, இல்ல வெளியே எங்கயாவது போவாங்களா?",
    self: "சனி, ஞாயிறு லீவு நாள்ல எப்படி இருக்கும்? வீட்லயே ரெஸ்ட்டா, இல்ல வெளியே எங்கயாவது போவீங்களா?",
    hint: "a short lowercase English phrase (max 6 words) that fits 'Weekends are for ___', e.g. 'family outings and movies with friends'",
    react:
      "React warmly to what they do, e.g. 'குடும்பத்தோட டைம் ஸ்பெண்ட் பண்றதா? ரொம்ப அழகுங்க!', " +
      "'ஃப்ரெண்ட்ஸோட அவுட்டிங்கா? ஜாலி தான்!'.",
    followUp:
      "Going out / trips: ask where they like to go or plan trips, e.g. 'ட்ரிப் போனா பொதுவா எங்க போவீங்க? ஹில் ஸ்டேஷனா, பீச்சா?'. " +
      "Staying home: ask what they enjoy doing at home, e.g. 'வீட்ல இருந்தா என்ன பண்ண பிடிக்கும்? சமையலா, சினிமாவா?'.",
  },
  {
    field: "hobbies",
    label: "Hobbies",
    ta: "வேற என்னென்ன {dat} பிடிக்கும்? சமையல், டான்ஸ், மியூசிக், சினிமா, புக்ஸ்… எதுவா இருந்தாலும் சொல்லுங்க!",
    self: "வேற என்னென்ன உங்களுக்குப் பிடிக்கும்? சமையல், டான்ஸ், மியூசிக், சினிமா, புக்ஸ்… எதுவா இருந்தாலும் சொல்லுங்க!",
    hint:
      `comma-separated hobbies. Use these exact names where they fit: ${HOBBIES.join(", ")}. ` +
      "Trips, outstation, hill stations, outings -> Travel. Anything else: a short English Title Case name.",
    react:
      "Get excited about one thing they said, e.g. 'ஹில் ஸ்டேஷன் ட்ரிப்பா? ஊட்டி, கொடைக்கானல்… செம்மங்க!', " +
      "'டான்ஸா? சூப்பர், ஜாலியான ஆளு தான்!'.",
    followUp:
      "Ask about the FIRST thing they mentioned, with curiosity, e.g. cooking -> 'அட, சமையலா? உங்க ஸ்பெஷல் டிஷ் என்ன?', " +
      "travel -> 'இதுவரைக்கும் போனதுல ரொம்பப் பிடிச்ச இடம் எது?', music -> 'யாரோட பாட்டு ரொம்பப் பிடிக்கும்?'. " +
      "If they already said Travel in a weekend trip answer, ask about a different thing they like.",
  },
  {
    field: "personality",
    label: "Personality",
    ta: "{nom} எப்படிப்பட்ட ஆளு? அமைதியானவங்களா, ஜாலியானவங்களா, குடும்பப் பாசம் உள்ளவங்களா? ரெண்டு மூணு வார்த்தைல சொல்லுங்க!",
    self: "நீங்க எப்படிப்பட்ட ஆளு? அமைதியானவரா, ஜாலியானவரா, குடும்பப் பாசம் உள்ளவரா? ரெண்டு மூணு வார்த்தைல சொல்லுங்க!",
    hint: `comma-separated traits, using only these exact names: ${PERSONALITY.join(", ")}`,
    react: "Compliment them warmly, e.g. 'ஜாலியான, குடும்பப் பாசம் உள்ள ஆளா? சூப்பர் காம்பினேஷன்ங்க!'.",
  },
  {
    field: "partner",
    label: "Looking for",
    ta: "கடைசி கேள்வி! {dat} வர்ற வாழ்க்கைத் துணை எப்படி இருக்கணும்னு நினைக்கிறீங்க? மனசுல இருக்கறத தாராளமா சொல்லுங்க.",
    self: "கடைசி கேள்வி! உங்க வாழ்க்கைத் துணை எப்படி இருக்கணும்னு நினைக்கிறீங்க? மனசுல இருக்கறத தாராளமா சொல்லுங்க.",
    hint: "one English sentence starting with 'Someone', e.g. 'Someone kind who respects my family.'",
    react: "Respond warmly and hopefully, e.g. 'கண்டிப்பா அப்படி ஒருத்தர தேடலாம்ங்க!'.",
    personalize:
      "Start with 'கடைசி கேள்வி!'. Connect ONE or TWO of their habits/likes to the partner, then ask openly. " +
      "Call the partner 'வாழ்க்கைத் துணை'. E.g. self + likes cooking -> 'உங்களுக்கு சமையல் பிடிக்கும்னு சொன்னீங்க. உங்க வாழ்க்கைத் துணையும் சமையல்ல கூட ஹெல்ப் பண்ணணும்னு நினைக்கிறீங்களா? வேற என்ன எதிர்பார்க்கறீங்க?'; " +
      "son + gym -> 'உங்க பையன் ஜிம் போறாருன்னு சொன்னீங்க. உங்க பையனுக்கு வர்ற வாழ்க்கைத் துணையும் ஃபிட்னஸ்ல ஆர்வமா இருக்கணுமா? வேற என்ன எதிர்பார்க்கறீங்க?'. " +
      "Never assume gender roles (e.g. never say the wife must cook).",
  },
];

// The question text to speak, given who the profile is for.
export function questionText(q: JodiQuestion, who: Who): string {
  if (who.isSelf && q.self) return q.self;
  const f = relationForms(who);
  return q.ta.replaceAll("{nom}", f.nom).replaceAll("{dat}", f.dat).replaceAll("{gen}", f.gen);
}

// Jodi's answers -> the register/3 fields (same names and formats the form
// submits), so the page opens already filled in.
export function toAboutYou(a: Record<string, string>): Record<string, string> {
  const clean = (v: string) => v.trim().replace(/\.$/, "");
  const sentence = (v: string) => { const c = clean(v); return c.charAt(0).toUpperCase() + c.slice(1) + "."; };
  const routine = [
    a.wakeUp && `I wake up around ${a.wakeUp}.`,
    a.weekday && `Weekdays: ${clean(a.weekday)}.`,
    a.exercise && !/^none$/i.test(a.exercise) && `For fitness: ${a.exercise}.`,
    a.weekend && `Weekends are for ${clean(a.weekend)}.`,
    a.weekendMore && sentence(a.weekendMore),
  ].filter(Boolean);

  const traits = (a.personality ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  const about = [
    traits.length && `I am ${traits.join(", ").toLowerCase()}.`,
    a.hobbies && `In my free time I enjoy ${a.hobbies.toLowerCase()}.`,
    a.hobbiesMore && sentence(a.hobbiesMore),
  ].filter(Boolean);

  const out: Record<string, string> = {};
  if (about.length) out.about_me = about.join(" ");
  if (routine.length) out.daily_routine = routine.join(" ");
  if (a.hobbies) out.hobbies = a.hobbies;
  if (traits.length) out.personality = traits.filter((t) => PERSONALITY.includes(t)).join(", ");
  if (a.partner) out.partner_expectations = a.partner;
  return out;
}

// Voices offered in the picker (Sarvam bulbul:v3 speakers). The first is the default.
// Each voice is its own character with a name (and an avatar, see
// app/jodi-ai/avatar-looks.ts). `ta` is how the character says its name.
export const JODI_VOICES = [
  { id: "kavitha", name: "Kavitha", ta: "கவிதா", gender: "female" },
  { id: "kavya", name: "Kavya", ta: "காவ்யா", gender: "female" },
  { id: "shruti", name: "Shruti", ta: "ஸ்ருதி", gender: "female" },
  { id: "roopa", name: "Roopa", ta: "ரூபா", gender: "female" },
  { id: "priya", name: "Priya", ta: "ப்ரியா", gender: "female" },
  { id: "mani", name: "Mani", ta: "மணி", gender: "male" },
  { id: "gokul", name: "Gokul", ta: "கோகுல்", gender: "male" },
  { id: "vijay", name: "Vijay", ta: "விஜய்", gender: "male" },
  { id: "anand", name: "Anand", ta: "ஆனந்த்", gender: "male" },
] as const;

export type JodiVoice = (typeof JODI_VOICES)[number];

export function voiceById(id: string): JodiVoice {
  return JODI_VOICES.find((v) => v.id === id) ?? JODI_VOICES[0];
}

// What a character says when tapped in the picker.
export function jodiVoiceSample(v: JodiVoice): string {
  return `ஹாய்! நான் ${v.ta}. உங்களுக்கு நல்ல ஜோடி கண்டுபிடிக்க உதவி பண்ணட்டுமா?`;
}
