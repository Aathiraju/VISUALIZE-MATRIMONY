import { HOBBIES, PERSONALITY } from "@/lib/about-options";
import { personNote, type Who } from "@/lib/jodi-ai-questions";
import { sarvamChat } from "@/lib/sarvam";

// POST { transcript: [{ q, a }], isSelf, relation? } -> the register/3 "About you" fields
//   { about_me, daily_routine, hobbies: string[], personality: string[], partner_expectations }
// Written from EVERYTHING the user said in the Jodi chat (Tamil / Tanglish /
// English), in first person as the bride/groom, keeping their own details
// ("10 mins prayer and Bible reading", "start a farming business together").

type Turn = { q: string; a: string };
export type AboutYouSummary = {
  about_me: string;
  daily_routine: string;
  hobbies: string[];
  personality: string[];
  partner_expectations: string;
  conversation_summary: string;
  keywords: string[];
};

const EXAMPLE = {
  about_me: "I like to play cricket, chess and badminton, and I do farming on my own land.",
  daily_routine:
    "I wake up at 8 am, spend 10 minutes on prayer and Bible reading, then exercise and walk for 30 minutes. I work at the office from 11 am to 6 pm. After reaching home I prepare dinner and watch the news.",
  hobbies: ["Farming", "Tech learning", "Travel"],
  personality: ["Cheerful", "Patient", "Family-oriented"],
  partner_expectations:
    "I want a partner who respects my work, is kind to my family and likes simple trips together. We would also like to start a farming business together.",
  conversation_summary:
    "Wakes up at 8 am, prays and reads the Bible, exercises and walks, works 11 am to 6 pm, cooks dinner and watches the news. Loves farming, tech learning and travel. Patient, cheerful and family-oriented. Wants a kind partner who respects their work and wants to start a farming business together.",
  keywords: ["8 am wake up", "Bible reading", "walking", "office 11-6", "cooks dinner", "farming", "tech learning", "travel", "family-oriented", "farming business"],
};

function parse(raw: string): AboutYouSummary | null {
  const json = raw.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return null;
  try {
    const o = JSON.parse(json) as Partial<Record<keyof AboutYouSummary, unknown>>;
    const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    // Use register/3's chip names when they match ("cricket" -> "Cricket"),
    // so those chips show as picked; other entries become custom chips.
    const list = (v: unknown, names: string[], max = 8) => [
      ...new Set(
        (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [])
          .map((x) => String(x).trim())
          .filter(Boolean)
          .map((x) => names.find((n) => n.toLowerCase() === x.toLowerCase()) ?? x),
      ),
    ].slice(0, max);
    return {
      about_me: text(o.about_me),
      daily_routine: text(o.daily_routine),
      hobbies: list(o.hobbies, HOBBIES),
      personality: list(o.personality, PERSONALITY),
      partner_expectations: text(o.partner_expectations),
      conversation_summary: text(o.conversation_summary),
      keywords: list(o.keywords, [], 15),
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const { transcript, isSelf, relation } = (await request.json()) as {
      transcript?: Turn[];
      isSelf?: boolean;
      relation?: string;
    };
    const turns = (transcript ?? [])
      .filter((t) => t && typeof t.a === "string" && t.a.trim())
      .slice(0, 40)
      .map((t) => `Jodi: ${String(t.q ?? "").slice(0, 300)}\nUser: ${t.a.slice(0, 800)}`)
      .join("\n\n");
    if (!turns) return Response.json({ error: "transcript is required" }, { status: 400 });

    const who: Who = { name: "", isSelf: !!isSelf, relation: String(relation ?? "").slice(0, 20) };
    const messages = [
      {
        role: "system" as const,
        content:
          "You write matrimony profile sections from a voice conversation in Tamil / Tanglish / English. " +
          `${personNote(who)} ` +
          "Write everything in simple, natural English, in FIRST PERSON as the bride/groom ('I ...'), even if a parent was speaking. " +
          "Keep every concrete detail the user actually said: times, places, foods, habits, religion/prayer, work hours, plans, wishes. " +
          "Never invent anything they did not say; if a section has nothing, leave it as an empty string or empty list. " +
          "hobbies: ONLY the activities the user actually named (each one separately, 1-2 words, Title Case, in English); never add ones they did not say. " +
          "personality: ONLY traits the user actually said about the person (1-2 words each, in English); never add others. " +
          "about_me: 1-3 sentences about who they are and what they love. " +
          "daily_routine: their weekday day in order (wake up -> prayer/exercise -> work -> evening), then weekends; include exercise if mentioned. " +
          "partner_expectations: what they want in a partner, in their words. " +
          "conversation_summary: 2-4 short sentences in third person about the bride/groom (He/She ...; never 'your son' or 'you') covering EVERYTHING the user said in the whole conversation. " +
          "keywords: 5-15 short English keywords/phrases (1-3 words) of the concrete things they said (times, habits, places, hobbies, traits, wishes). " +
          `Respond ONLY with JSON in exactly this shape, e.g.: ${JSON.stringify(EXAMPLE)}`,
      },
      { role: "user" as const, content: `Conversation:\n\n${turns}` },
    ];

    // The model occasionally returns non-JSON; one retry fixes it.
    const out = parse(await sarvamChat(messages, { maxTokens: 1200 })) ?? parse(await sarvamChat(messages, { maxTokens: 1200 }));
    if (!out) return Response.json({ error: "Could not write the summary" }, { status: 502 });
    return Response.json(out);
  } catch (e) {
    console.error(e);
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
