import { JODI_QUESTIONS, personNote, relationForms, type Who } from "@/lib/jodi-ai-questions";
import { sarvamChat } from "@/lib/sarvam";

// POST { field, answer, isSelf, relation?, followUp?, pending?, recent? }
//   -> { ok, value, reply, follow, also }
// Sarvam's model reads the user's spoken answer (Tamil / English / Tanglish),
// pulls out the value for this field and writes a short, warm Tamil reply.
//  - ok=false: the answer was unclear; Jodi asks again.
//  - follow: for questions that allow it, one related next question built
//    from what they said (e.g. "trips on weekends" -> "where do you go?").
//  - followUp: set when `answer` replies to that follow-up question.
//  - also: answers to LATER questions the user already gave in passing (e.g.
//    "I wake up at 5 and go to the gym" also answers exercise), so Jodi skips
//    them instead of asking again. `pending` lists the fields still to ask.
//  - recent: Jodi's last few replies, so it doesn't say the same thing again.

type Understood = { ok: boolean; value: string; reply: string; follow: string; also: Record<string, string> };

function parse(raw: string): Understood | null {
  const json = raw.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return null;
  try {
    const o = JSON.parse(json) as Partial<Understood>;
    return {
      ok: o.ok !== false,
      value: String(o.value ?? "").trim(),
      reply: String(o.reply ?? "").trim(),
      follow: String(o.follow ?? "").trim(),
      also: o.also && typeof o.also === "object" ? (o.also as Record<string, string>) : {},
    };
  } catch {
    return null;
  }
}

// The model sometimes tacks a stray "ங்க" onto a word that already ends in it.
const tidy = (t: string) => t.replace(/\s+ங்க(?=[?!.,]|$)/g, "").trim();

const SYSTEM =
  "You are Jodi, a warm, cheerful friend helping a family sign up on Vision Jodii app. " +
  "Talk like a real person from Tamil Nadu chatting, NOT like a form or a robot. " +
  "Use spoken Tamil (பேச்சுத் தமிழ்), not formal written Tamil: say 'உங்க', 'சொல்லுங்க', 'சூப்பர்ங்க', 'அருமை', 'ஓ', 'அட'. " +
  "Never use stiff words like 'சுயவிவரம்', 'தெரிவிக்கவும்', 'பதிவு செய்துள்ளேன்', 'புரிந்து கொண்டேன்'. " +
  "Stay respectful with 'ங்க' (elders may be speaking). " +
  "Respond ONLY with JSON, no other text: " +
  '{"ok": true|false, "value": "<extracted value in English>", "reply": "<Tamil reaction, max 12 words>", "follow": "<Tamil question or empty string>", "also": {}}. ' +
  "For habits and likes, any honest answer is ok=true, including 'no', 'nothing', 'None'. Never judge or advise. " +
  "If ok=true: 'reply' reacts naturally to what they said, often echoing it, like a friend would — e.g. " +
  "'ஓ, சீக்கிரம் எழுந்திருப்பீங்களா? செம்ம!', 'அட, சமையலா? சூப்பர்!'. 'reply' never asks a question. " +
  "If ok=false (the answer doesn't fit the question): 'reply' gently asks again, e.g. 'அச்சச்சோ, நேரம் மட்டும் சொல்லுங்களேன்?', and 'follow' is empty.";

export async function POST(request: Request) {
  try {
    const { field, answer, isSelf, relation, followUp, pending, recent } = (await request.json()) as {
      field?: string;
      answer?: string;
      isSelf?: boolean;
      relation?: string; // "Creating profile for": Son, Daughter, Brother...
      followUp?: string; // the follow-up question Jodi asked, when answering it
      pending?: string[]; // later fields not answered yet
      recent?: string[]; // Jodi's last few replies
    };
    const q = JODI_QUESTIONS.find((x) => x.field === field);
    if (!q || !answer?.trim()) {
      return Response.json({ error: "field and answer are required" }, { status: 400 });
    }
    const who: Who = { name: "", isSelf: !!isSelf, relation: String(relation ?? "").slice(0, 20) };
    const person = personNote(who);
    const f = relationForms(who);
    // The follow-up examples are written for "நீங்க"; say who to ask about.
    const aboutWho = who.isSelf
      ? "Ask the user about themselves ('நீங்க', verbs like 'போவீங்க')."
      : `Ask about ${f.nom}, NOT the user: e.g. '${f.nom} எங்க போவாங்க?', '${f.dat} என்ன பிடிக்கும்?' (verbs like 'போவாங்க', never 'போவீங்க').`;

    const task = followUp
      ? `Jodi asked this follow-up (Tamil): ${followUp.slice(0, 400)}\n` +
        "Extract: ONE short first-person English sentence (max 12 words), e.g. 'I love hill stations like Ooty and Kodaikanal.', 'My special dish is biryani.'\n" +
        "How to react: warmly, echoing one detail they said.\n" +
        "follow: always empty.\n"
      : `Question asked (Tamil): ${q.ta}\nExtract: ${q.hint}\n` +
        (q.react ? `How to react: ${q.react}\n` : "") +
        (q.followUp
          ? `follow: if ok=true, ONE short, curious spoken-Tamil question about what they just said (max 14 words). ${aboutWho} ${q.followUp}\n`
          : "follow: always empty.\n");

    // Later questions the answer might already cover (never the personalised one).
    const later = JODI_QUESTIONS.filter((x) => pending?.includes(x.field) && x.field !== q.field && x.skipIfAnswered);
    const alsoTask = later.length
      ? "also: ONLY if the user explicitly states this exact information (e.g. they say they go to the gym), add it as " +
        '{"<field>": "<value>"}; otherwise {}. Do not guess.\n' +
        later.map((x) => `  - ${x.field}: ${x.hint}`).join("\n") +
        "\n"
      : "also: always {}.\n";
    // Words Jodi just used to react (e.g. "அருமைங்க", "சூப்பர்ங்க"): ban them for this reply.
    const used = new Set<string>();
    for (const r of (recent ?? []).slice(-4)) {
      for (const w of String(r).split(/[\s,]+/)) {
        const word = w.replace(/[!?.।]+$/, "");
        if (word && (/[!?]$/.test(w) || /ங்க$/.test(word))) used.add(word);
      }
    }
    const avoidTask = used.size
      ? `Vary your words. Do NOT use any of these words in 'reply' (you just said them): ${[...used].slice(0, 12).join(", ")}. ` +
        "Pick a different reaction, e.g. 'செம்ம!', 'நல்ல விஷயம்!', 'கேக்கவே சந்தோஷமா இருக்கு!', 'வாவ்!', 'ஓஹோ!'.\n"
      : "";

    const messages = [
      { role: "system" as const, content: `${SYSTEM} ${person}` },
      { role: "user" as const, content: `${task}${alsoTask}${avoidTask}User's answer: ${answer.slice(0, 1000)}` },
    ];

    // The model occasionally returns non-JSON; one retry fixes it.
    const out = parse(await sarvamChat(messages)) ??
      parse(await sarvamChat(messages)) ?? { ok: true, value: answer.trim(), reply: "சரிங்க, சூப்பர்!", follow: "", also: {} };
    if (!out.reply) out.reply = out.ok ? "சரிங்க, சூப்பர்!" : "அச்சச்சோ, இன்னொரு தடவை சொல்லுங்களேன்?";
    if (out.ok && !out.value) out.value = answer.trim();
    if (!out.ok || followUp || !q.followUp) out.follow = "";
    out.reply = tidy(out.reply);
    out.follow = tidy(out.follow);
    // Keep only real, still-pending fields with a usable value.
    const allowed = new Set(later.map((x) => x.field));
    out.also = Object.fromEntries(
      Object.entries(out.also)
        .filter(([k, v]) => allowed.has(k) && typeof v === "string" && v.trim() && !/^(none|unknown|n\/a)$/i.test(v.trim()))
        .map(([k, v]) => [k, v.trim()]),
    );
    if (!out.ok) out.also = {};
    return Response.json(out);
  } catch (e) {
    console.error(e);
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
