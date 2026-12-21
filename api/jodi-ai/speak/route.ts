import { JODI_VOICES } from "@/lib/jodi-ai-questions";
import { sarvamSpeak } from "@/lib/sarvam";

// POST { text, voice? } -> { audio } (base64 WAV of Jodi AI saying it in Tamil)
export async function POST(request: Request) {
  try {
    const { text, voice } = (await request.json()) as { text?: string; voice?: string };
    if (!text?.trim()) return Response.json({ error: "text is required" }, { status: 400 });
    const speaker = JODI_VOICES.find((v) => v.id === voice)?.id ?? JODI_VOICES[0].id;
    const audio = await sarvamSpeak(text.slice(0, 1500), speaker);
    return Response.json({ audio });
  } catch (e) {
    console.error(e);
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
