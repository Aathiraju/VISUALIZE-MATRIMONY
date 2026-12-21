import { JODI_QUESTIONS, personNote, questionText, type Who } from "@/lib/jodi-ai-questions";
import { sarvamChat } from "@/lib/sarvam";

// POST { field, answers, isSelf, relation? } -> { question }
// Rewrites a question so it builds on what the user already said, e.g. the
// partner question after "my son loves cooking":
//   "உங்க பையனுக்கு சமையல் பிடிக்கும்னு சொன்னீங்க. உங்க பையனுக்கு வர்ற
//    வாழ்க்கைத் துணையும் சமையல்ல கூட ஹெல்ப் பண்ணணுமா? வேற என்ன எதிர்பார்க்கறீங்க?"
// Falls back to the fixed question if the model gives nothing usable.

export async function POST(request: Request) {
  let fallback = "";
  try {
    const { field, answers, isSelf, relation } = (await request.json()) as {
      field?: string;
      answers?: Record<string, string>;
      isSelf?: boolean;
      relation?: string;
    };
    const who: Who = { name: "", isSelf: !!isSelf, relation: String(relation ?? "").slice(0, 20) };
    const q = JODI_QUESTIONS.find((x) => x.field === field);
    if (!q?.personalize) return Response.json({ error: "unknown field" }, { status: 400 });
    fallback = questionText(q, who);

    const known = Object.entries(answers ?? {})
      .slice(0, 20)
      .map(([k, v]) => `- ${k}: ${String(v).slice(0, 120)}`)
      .join("\n");

    const raw = await sarvamChat([
      {
        role: "system",
        content:
          "You are Jodi, a warm friend helping a family sign up on a Tamil matrimony app. " +
          "Write ONE question in spoken Tamil (பேச்சுத் தமிழ்), friendly and respectful with 'ங்க', max 30 words. " +
          `${personNote(who)} ` +
          "Output only the question text, nothing else: no quotes, no English, no explanation.",
      },
      {
        role: "user",
        content: `What we know so far (English):\n${known}\n\nBase question: ${fallback}\nHow to personalise: ${q.personalize}`,
      },
    ]);

    const question = raw
      .replace(/^["'“”\s]+|["'“”\s]+$/g, "")
      .split("\n")[0]
      .replace(/\s+ங்க(?=[?!.,]|$)/g, ""); // stray "ங்க" the model sometimes adds
    // Must be Tamil and a sane length, else use the fixed question.
    const ok = /[\u0B80-\u0BFF]/.test(question) && question.length > 10 && question.length < 400;
    return Response.json({ question: ok ? question : fallback });
  } catch (e) {
    console.error(e);
    return fallback ? Response.json({ question: fallback }) : Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
