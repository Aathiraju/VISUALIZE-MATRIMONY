// Server-only helper for Sarvam AI. The API key is read from SARVAM_API_KEY
// (.env.local) and never reaches the browser: the Jodi AI page calls our own
// /api/jodi-ai/* routes, which call Sarvam from here.

const BASE = "https://api.sarvam.ai";

function key(): string {
  const k = process.env.SARVAM_API_KEY;
  if (!k) throw new Error("SARVAM_API_KEY is missing: add it to .env.local");
  return k;
}

async function fail(res: Response, what: string): Promise<never> {
  const body = await res.text().catch(() => "");
  throw new Error(`Sarvam ${what} failed (${res.status}): ${body.slice(0, 300)}`);
}

// Text -> Tamil speech. Returns a base64 WAV.
// temperature (0-1) is how expressive the voice is: higher sounds less flat
// and more like a person talking; too high starts to wobble.
export async function sarvamSpeak(text: string, speaker: string): Promise<string> {
  const res = await fetch(`${BASE}/text-to-speech`, {
    method: "POST",
    headers: { "api-subscription-key": key(), "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      target_language_code: "ta-IN",
      model: "bulbul:v3",
      speaker,
      temperature: 0.75,
      pace: 1.05,
    }),
  });
  if (!res.ok) await fail(res, "text-to-speech");
  const data = (await res.json()) as { audios?: string[] };
  if (!data.audios?.[0]) throw new Error("Sarvam text-to-speech returned no audio");
  return data.audios[0];
}

// Speech (WAV) -> text. Tamil, English or Tanglish all come back as one transcript.
export async function sarvamListen(audio: Blob): Promise<string> {
  const form = new FormData();
  form.append("file", audio, "answer.wav");
  form.append("model", "saarika:v2.5");
  form.append("language_code", "unknown"); // auto-detect: users mix Tamil and English
  const res = await fetch(`${BASE}/speech-to-text`, {
    method: "POST",
    headers: { "api-subscription-key": key() },
    body: form,
  });
  if (!res.ok) await fail(res, "speech-to-text");
  const data = (await res.json()) as { transcript?: string };
  return (data.transcript ?? "").trim();
}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function sarvamChat(messages: ChatMessage[], opts: { maxTokens?: number } = {}): Promise<string> {
  const res = await fetch(`${BASE}/v1/chat/completions`, {
    method: "POST",
    headers: { "api-subscription-key": key(), "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-105b-conversations",
      messages,
      max_tokens: opts.maxTokens ?? 300,
      temperature: 0.2,
    }),
  });
  if (!res.ok) await fail(res, "chat");
  const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}
