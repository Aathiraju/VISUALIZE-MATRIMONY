// Voice-over for the story video: turns one caption into speech and returns it as
// a WAV file. A male voice for grooms, a female voice for brides; Tamil captions
// are read by a Tamil voice.
//
// Uses Sarvam (Bulbul) when SARVAM_API_KEY is set in .env.local, otherwise Gemini TTS
// with GEMINI_API_KEY. SARVAM_TTS_MODEL / SARVAM_SPEAKER_* and GEMINI_TTS_MODEL /
// GEMINI_TTS_VOICE_* override the defaults. Clips are cached in memory, so replaying
// or saving the video costs nothing extra.

const SARVAM = {
  model: process.env.SARVAM_TTS_MODEL || "bulbul:v3",
  speakers: {
    "en-IN": { m: process.env.SARVAM_SPEAKER_MALE || "shubh", f: process.env.SARVAM_SPEAKER_FEMALE || "priya" },
    "ta-IN": { m: process.env.SARVAM_SPEAKER_MALE_TA || "gokul", f: process.env.SARVAM_SPEAKER_FEMALE_TA || "kavitha" },
  },
};

async function sarvam(key: string, text: string, gender: "m" | "f") {
  const lang = /[\u0B80-\u0BFF]/.test(text) ? "ta-IN" : "en-IN";
  const speaker = SARVAM.speakers[lang][gender];
  const res = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "content-type": "application/json", "api-subscription-key": key },
    body: JSON.stringify({
      text,
      target_language_code: lang,
      model: SARVAM.model,
      speaker,
      // clarity: full-band 48 kHz audio, a slightly slower pace, steadier delivery,
      // and Sarvam's text clean-up for mixed Tamil/English, numbers and names
      speech_sample_rate: 48000,
      pace: Number(process.env.SARVAM_PACE || 0.92),
      temperature: 0.5,
      enable_preprocessing: true,
    }),
  });
  if (!res.ok) return { status: res.status, error: (await res.text()).slice(0, 300), id: "" };
  const data = (await res.json()) as { audios?: string[] };
  if (!data.audios?.[0]) return { status: 502, error: "no audio in the response", id: "" };
  return { wav: Buffer.from(data.audios[0], "base64"), id: `sarvam:${speaker}` };
}

const API = "https://generativelanguage.googleapis.com/v1beta";
const VOICES = {
  m: process.env.GEMINI_TTS_VOICE_MALE || "Charon",
  f: process.env.GEMINI_TTS_VOICE_FEMALE || "Kore",
};
const FALLBACK_MODELS = ["gemini-2.5-flash-preview-tts", "gemini-2.5-pro-preview-tts"];

const cache = new Map<string, Buffer>();
const MAX_CACHE = 500;
let models: string[] | null = null;

async function ttsModels(key: string): Promise<string[]> {
  if (process.env.GEMINI_TTS_MODEL) return [process.env.GEMINI_TTS_MODEL];
  if (models) return models;
  try {
    const res = await fetch(`${API}/models?pageSize=1000`, { headers: { "x-goog-api-key": key } });
    const data = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
    const found = (data.models ?? [])
      .filter((m) => /tts/i.test(m.name) && (m.supportedGenerationMethods ?? ["generateContent"]).includes("generateContent"))
      .map((m) => m.name.replace(/^models\//, ""))
      // prefer flash (fast) over pro, and newer versions first
      .sort((a, b) => Number(/lite/.test(a)) - Number(/lite/.test(b)) || Number(/pro/.test(a)) - Number(/pro/.test(b)) || b.localeCompare(a, undefined, { numeric: true }));
    models = found.length ? found : FALLBACK_MODELS;
  } catch {
    models = FALLBACK_MODELS;
  }
  return models;
}

// Gemini returns raw 16-bit PCM ("audio/L16;rate=24000"); wrap it in a WAV header.
function pcmToWav(pcm: Buffer, rate: number): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

async function speak(key: string, model: string, text: string, voice: string) {
  const res = await fetch(`${API}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `Say warmly and clearly, like a friendly narrator of a short wedding-profile film: ${text}` }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
      },
    }),
  });
  if (!res.ok) return { status: res.status, error: (await res.text()).slice(0, 300) };
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[];
  };
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!part?.data) return { status: 502, error: "no audio in the response" };
  const pcm = Buffer.from(part.data, "base64");
  const rate = Number(/rate=(\d+)/.exec(part.mimeType ?? "")?.[1] ?? 24000);
  return { wav: /wav/i.test(part.mimeType ?? "") ? pcm : pcmToWav(pcm, rate) };
}

export async function POST(request: Request) {
  const sarvamKey = process.env.SARVAM_API_KEY;
  const key = process.env.GEMINI_API_KEY;
  if (!sarvamKey && !key)
    return Response.json({ error: "Voice-over is off: set SARVAM_API_KEY (or GEMINI_API_KEY)." }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { text?: unknown; gender?: unknown };
  const text = typeof body.text === "string" ? body.text.trim().slice(0, 400) : "";
  if (!text) return Response.json({ error: "text is required" }, { status: 400 });
  const gender = body.gender === "f" ? "f" : "m";

  if (sarvamKey) {
    const ck = `sarvam:v2:${gender}\n${text}`; // v2 = the clarity settings above
    let wav = cache.get(ck);
    if (!wav) {
      const r = await sarvam(sarvamKey, text, gender);
      if (!("wav" in r) || !r.wav) return Response.json({ error: r.error }, { status: r.status === 429 ? 429 : 502 });
      wav = r.wav;
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string);
      cache.set(ck, wav);
    }
    return new Response(new Uint8Array(wav), {
      headers: { "content-type": "audio/wav", "cache-control": "private, max-age=86400" },
    });
  }

  const voice = VOICES[gender];
  const id = `${voice}\n${text}`;
  let wav = cache.get(id);
  if (!wav) {
    if (!key) return Response.json({ error: "Voice-over is off." }, { status: 503 });
    let last = { status: 502, error: "no TTS model available" };
    for (const model of await ttsModels(key)) {
      const r = await speak(key, model, text, voice);
      if ("wav" in r && r.wav) {
        wav = r.wav;
        // remember the model that worked so later clips go straight to it
        if (!process.env.GEMINI_TTS_MODEL && models && models[0] !== model) models = [model, ...models.filter((m) => m !== model)];
        break;
      }
      last = r as { status: number; error: string };
      if (last.status === 429 || last.status === 401 || last.status === 403) break; // same answer from every model
    }
    if (!wav) return Response.json({ error: last.error }, { status: last.status === 429 ? 429 : 502 });
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string);
    cache.set(id, wav);
  }
  return new Response(new Uint8Array(wav), {
    headers: { "content-type": "audio/wav", "cache-control": "private, max-age=86400" },
  });
}
