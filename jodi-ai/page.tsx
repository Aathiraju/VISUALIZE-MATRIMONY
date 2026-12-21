"use client";

// Jodi AI: a hands-free Tamil voice chat, powered by Sarvam AI, that fills
// register/3 "About you".
//
// 1. Shows the details already given on register/1-2 and reads them back once.
// 2. Asks each question (Sarvam TTS), then listens on its own: the mic stays
//    on for the whole chat, recording starts when Jodi stops talking and ends
//    when the user goes quiet. No buttons needed.
// 3. Speech -> text (Sarvam STT) -> Sarvam's model understands the answer ->
//    Jodi reacts and asks the next question (or asks again if unclear).
// 4. Saves the answers into register/3 and sends the user there to review.

import { useRouter } from "next/navigation";
import { BrandWordmark } from "@/app/ui/brand-wordmark";
import { useCallback, useEffect, useRef, useState } from "react";

import { P3_FROM_AI_KEY } from "@/lib/about-options";
import { lookFor } from "./avatar-looks";
import { type AvatarMood, JodiAvatar } from "./jodi-avatar";
import {
  JODI_DIDNT_HEAR,
  JODI_MOVE_ON,
  JODI_OUTRO,
  JODI_PAUSED,
  JODI_QUESTIONS,
  JODI_STILL_LISTENING,
  JODI_VOICES,
  jodiGreeting,
  jodiVoiceSample,
  voiceById,
  jodiLetsTalk,
  questionText,
  toAboutYou,
  type Who,
} from "@/lib/jodi-ai-questions";
import { type Detail, readRegistration } from "@/lib/jodi-ai-registration";
import { isRecordedIntro } from "@/lib/recorded-intro";
import { submitOnboarding } from "@/lib/submit-onboarding";

type Summary = {
  about_me: string;
  daily_routine: string;
  hobbies: string[];
  personality: string[];
  partner_expectations: string;
  conversation_summary: string;
  keywords: string[];
};

// Merge into register/3's saved answers so that page opens filled in.
// Prefer the full summary of everything the user said; fall back to the short
// extracted answers for any field the summary left empty.
function saveToAboutYou(answers: Record<string, string>, summary: Summary | null) {
  const prev = JSON.parse(sessionStorage.getItem("jodii:p3") ?? "{}") as Record<string, string>;
  const full: Record<string, string> = {};
  if (summary) {
    if (summary.about_me) full.about_me = summary.about_me;
    if (summary.daily_routine) full.daily_routine = summary.daily_routine;
    if (summary.hobbies.length) full.hobbies = summary.hobbies.join(", ");
    if (summary.personality.length) full.personality = summary.personality.join(", ");
    if (summary.partner_expectations) full.partner_expectations = summary.partner_expectations;
  }
  sessionStorage.setItem("jodii:p3", JSON.stringify({ ...prev, ...toAboutYou(answers), ...full }));
  // register/3 only pre-fills its text boxes when they came from this chat.
  sessionStorage.setItem(P3_FROM_AI_KEY, "1");
}

type Msg = { from: "jodi" | "user"; text: string } | { from: "details"; items: Detail[] };
type Phase = "start" | "speaking" | "listening" | "thinking" | "paused" | "done";

const STATUS: Record<Phase, string> = {
  start: "",
  speaking: "ஜோடி பேசுது…",
  listening: "🎧 கேட்டுக்கிட்டு இருக்கேன்… பேசுங்க",
  thinking: "புரிஞ்சுக்கிறேன்…",
  paused: "🎤 தட்டினா மறுபடியும் கேப்பேன்",
  done: "முடிஞ்சது!",
};

// ---- audio helpers ---------------------------------------------------------

const EARPHONE = /earpods|airpods|headset|headphone|earphone|buds|bluetooth|hands-free/i;
const SPEECH_RMS = 0.02; // louder than this counts as talking
const END_SILENCE_MS = 1500; // this much quiet after speaking = answer finished
const WAIT_FOR_SPEECH_MS = 12000; // nothing said for this long = silent turn
const MAX_TURN_MS = 30000;
const MAX_SILENT_TURNS = 2; // then pause and wait for a 🎤 tap

function micError(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Microphone is blocked. Click the 🔒 icon next to the address bar → allow Microphone, then reload. On Mac also check System Settings → Privacy & Security → Microphone → turn on your browser.";
  if (name === "NotFoundError" || name === "OverconstrainedError")
    return "That microphone was not found. Re-plug your earphones and pick the mic again below.";
  if (name === "NotReadableError")
    return "The microphone is busy in another app (Zoom, Meet, Teams?). Close it and try again.";
  return "Could not start the microphone. You can type your answer below.";
}

// Browsers record webm/mp4; Sarvam is happiest with WAV, so convert to 16 kHz mono WAV.
async function toWav(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext();
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  await ctx.close();
  const rate = 16000;
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start();
  const pcm = (await offline.startRendering()).getChannelData(0);

  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + pcm.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([buf], { type: "audio/wav" });
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data as T;
}

// One listening turn's outcome.
type Heard = { kind: "audio"; blob: Blob } | { kind: "silent" } | { kind: "cancelled" };

// ---- page ------------------------------------------------------------------

export default function JodiAiPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // "Review & save": the About-you answers Jodi filled in (saved to jodii:p3)
  // plus register/1 and register/2 go to POST /api/onboarding, then the story video.
  // (Users who recorded their own video skip the API and go to /done.)
  async function saveProfile() {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    let aboutYou: Record<string, string> = {};
    try {
      aboutYou = JSON.parse(sessionStorage.getItem("jodii:p3") ?? "{}") as Record<string, string>;
    } catch {
      /* nothing saved */
    }
    // The chat was in Tamil: narrate the profile in Tamil unless chosen otherwise.
    if (!aboutYou.narration_language) aboutYou.narration_language = "ta";
    sessionStorage.setItem("jodii:p3", JSON.stringify(aboutYou));
    // recorded their own intro: no API call and no 2D / 3D story video;
    // /done previews the video they recorded, with the next step's button
    if (isRecordedIntro()) {
      router.push("/done");
      return;
    }
    const r = await submitOnboarding(aboutYou);
    if (!r.ok) {
      setSaveError(r.error);
      setSaving(false);
      return;
    }
    router.push("/intro-video");
  }

  const [phase, setPhase] = useState<Phase>("start");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<Summary | null>(null);
  const [who, setWho] = useState<Who>({ name: "", isSelf: true });
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [micId, setMicId] = useState("");
  const [level, setLevel] = useState(0);
  const [voiceBlocked, setVoiceBlocked] = useState(false);
  const [speakingNow, setSpeakingNow] = useState(false);
  const [lastSpoken, setLastSpoken] = useState("");
  const [voice, setVoice] = useState<string>(JODI_VOICES[0].id);
  const [previewing, setPreviewing] = useState("");

  // The conversation runs as one long async chain, so it reads live values
  // from refs (state captured in a closure would be stale by question 2).
  const stepRef = useRef(0);
  const answersRef = useRef<Record<string, string>>({});
  const whoRef = useRef<Who>({ name: "", isSelf: true });
  const voiceRef = useRef(voice);
  const micIdRef = useRef("");
  const silentTurnsRef = useRef(0);
  // The related follow-up Jodi just asked (from the last answer), if any.
  const followUpRef = useRef<string | null>(null);
  const retriesRef = useRef(0); // times the current question was asked again
  const recentRepliesRef = useRef<string[]>([]); // so Jodi varies its words
  const lastQuestionRef = useRef(""); // what Jodi last asked, for the transcript
  const transcriptRef = useRef<{ q: string; a: string }[]>([]); // everything the user said

  // Audio out (Jodi's voice): one AudioContext, unlocked by the Start tap.
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playIdRef = useRef(0); // bumped by every play(); see play()
  // Jodi's voice passes through this analyser so the avatar's mouth can follow it.
  const outAnalyserRef = useRef<AnalyserNode | null>(null);
  const micLevelRef = useRef(0); // user's voice level, for the avatar's listening rings
  const clipCache = useRef(new Map<string, Promise<string>>()); // voice|text -> base64 WAV

  // Audio in (user's voice): one mic stream kept open for the whole chat.
  const streamRef = useRef<MediaStream | null>(null);
  const streamPending = useRef<Promise<MediaStream | null> | null>(null);
  const cancelTurnRef = useRef<(() => void) | null>(null);
  const finishTurnRef = useRef<(() => void) | null>(null);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, phase]);

  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);

  // Release the mic when leaving the page.
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const say = (from: "jodi" | "user", text: string) => setMsgs((m) => [...m, { from, text }]);

  // ---- speaking ------------------------------------------------------------

  // Must run inside a tap/click: creates + resumes the AudioContext and plays
  // a silent sample, which is what unlocks sound in Chrome and Safari.
  function unlockAudio() {
    const ctx = (ctxRef.current ??= new AudioContext());
    ctx.resume().catch(() => {});
    const s = ctx.createBufferSource();
    s.buffer = ctx.createBuffer(1, 1, 22050);
    s.connect(ctx.destination);
    s.start();
    setVoiceBlocked(false);
  }

  function stopSpeaking() {
    sourceRef.current?.stop(); // fires onended, so the conversation moves on
  }

  // Start fetching a clip now (or reuse one already fetched / in flight), so
  // upcoming lines are ready by the time Jodi gets to them.
  function fetchClip(text: string, withVoice = voiceRef.current): Promise<string> {
    const key = `${withVoice}|${text}`;
    let clip = clipCache.current.get(key);
    if (!clip) {
      clip = postJson<{ audio: string }>("/api/jodi-ai/speak", { text, voice: withVoice }).then((r) => r.audio);
      clip.catch(() => clipCache.current.delete(key)); // failed: allow a retry
      clipCache.current.set(key, clip);
    }
    return clip;
  }

  // Play the Tamil clip for `text`. Resolves when it ends, is skipped, or
  // can't play; the text is on screen either way.
  async function play(text: string, withVoice = voiceRef.current) {
    // Only the newest play() may sound: a new one (e.g. tapping another
    // avatar) silences the current voice at once, and an older clip that
    // finishes loading later is dropped instead of cutting in.
    const id = ++playIdRef.current;
    sourceRef.current?.stop();
    setLastSpoken(text);
    try {
      const b64 = await fetchClip(text, withVoice);
      if (id !== playIdRef.current) return;
      const ctx = (ctxRef.current ??= new AudioContext());
      if (ctx.state !== "running") {
        await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 400))]);
      }
      if (ctx.state !== "running") {
        setVoiceBlocked(true);
        return;
      }
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const buffer = await ctx.decodeAudioData(bytes.buffer);
      if (id !== playIdRef.current) return;
      sourceRef.current?.stop();
      await new Promise<void>((resolve) => {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        if (!outAnalyserRef.current || outAnalyserRef.current.context !== ctx) {
          const a = ctx.createAnalyser();
          a.fftSize = 512;
          a.connect(ctx.destination);
          outAnalyserRef.current = a;
        }
        src.connect(outAnalyserRef.current);
        src.onended = () => {
          if (sourceRef.current === src) {
            sourceRef.current = null;
            setSpeakingNow(false);
          }
          resolve();
        };
        sourceRef.current = src;
        setSpeakingNow(true);
        src.start();
      });
    } catch (e) {
      setError(`Voice error: ${(e as Error).message}`);
    }
  }

  // Show Jodi's line and play it in Tamil.
  async function speak(text: string) {
    say("jodi", text);
    setPhase("speaking");
    await play(text);
  }

  // 🔊 on a bubble / "turn on voice" banner. If Jodi was listening, pause the
  // mic during the replay (so it doesn't hear itself), then listen again.
  async function replay(text: string) {
    unlockAudio();
    const wasListening = !!cancelTurnRef.current;
    cancelTurnRef.current?.();
    await play(text);
    if (wasListening) listenAndAnswer();
  }

  // ---- microphone ----------------------------------------------------------

  async function refreshMics() {
    const list = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === "audioinput" && d.deviceId !== "default" && d.deviceId !== "communications",
    );
    setMics(list);
    const keep = list.some((d) => d.deviceId === micIdRef.current);
    const pick = keep ? micIdRef.current : ((list.find((d) => EARPHONE.test(d.label)) ?? list[0])?.deviceId ?? "");
    micIdRef.current = pick;
    setMicId(pick);
  }

  // Plugging earphones in or out updates the list (and the next turn uses it).
  useEffect(() => {
    const md = navigator.mediaDevices;
    if (!md?.addEventListener) return;
    const onChange = () => mics.length && refreshMics();
    md.addEventListener("devicechange", onChange);
    return () => md.removeEventListener("devicechange", onChange);
  }, [mics.length]);

  // The open mic stream for the chosen device; opened once and reused. The
  // first call (on Start) shows the browser's permission prompt.
  async function getStream(): Promise<MediaStream | null> {
    const live = streamRef.current;
    const liveId = live?.getAudioTracks()[0]?.getSettings().deviceId;
    const wanted = micIdRef.current;
    if (live?.active && (!wanted || liveId === wanted)) return live;
    if (streamPending.current) return streamPending.current;

    streamPending.current = (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser can't use the microphone. Open this page in Chrome (not the VS Code preview).");
        return null;
      }
      try {
        live?.getTracks().forEach((t) => t.stop());
        const s = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: wanted ? { exact: wanted } : undefined,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        streamRef.current = s;
        await refreshMics();
        // First open uses the system default (often the laptop mic); switch to
        // the earphone mic if refreshMics picked one.
        const got = s.getAudioTracks()[0]?.getSettings().deviceId;
        if (micIdRef.current && got !== micIdRef.current) {
          streamPending.current = null;
          return getStream();
        }
        return s;
      } catch (e) {
        setError(micError(e));
        return null;
      } finally {
        streamPending.current = null;
      }
    })();
    return streamPending.current;
  }

  // Record one answer: starts now, stops by itself 1.5 s after the user stops
  // talking. Resolves "silent" if nothing was said, "cancelled" if typing / a
  // replay / a mic change took over.
  function recordTurn(stream: MediaStream): Promise<Heard> {
    return new Promise((resolve) => {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const startedAt = performance.now();
      let lastLoud = startedAt;
      let heard = false;
      let cancelled = false;
      let raf = 0;

      const stop = () => rec.state === "recording" && rec.stop();
      cancelTurnRef.current = () => {
        cancelled = true;
        stop();
      };
      finishTurnRef.current = () => {
        heard = true; // a 🎤 tap means "I'm done", send what we have
        stop();
      };

      const tick = () => {
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((s, x) => s + x * x, 0) / samples.length);
        setLevel(Math.min(1, rms * 10));
        micLevelRef.current = Math.min(1, rms * 10);
        const now = performance.now();
        if (rms > SPEECH_RMS) {
          heard = true;
          lastLoud = now;
        }
        const total = now - startedAt;
        if ((heard && now - lastLoud > END_SILENCE_MS) || (!heard && total > WAIT_FOR_SPEECH_MS) || total > MAX_TURN_MS) {
          stop();
          return;
        }
        raf = requestAnimationFrame(tick);
      };

      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = () => {
        cancelAnimationFrame(raf);
        ctx.close();
        setLevel(0);
        cancelTurnRef.current = null;
        finishTurnRef.current = null;
        if (cancelled) resolve({ kind: "cancelled" });
        else if (!heard) resolve({ kind: "silent" });
        else resolve({ kind: "audio", blob: new Blob(chunks, { type: rec.mimeType }) });
      };
      rec.start();
      raf = requestAnimationFrame(tick);
    });
  }

  // ---- conversation --------------------------------------------------------

  // Listen for the current question's answer and handle it. Hands-free: called
  // right after Jodi finishes speaking.
  async function listenAndAnswer(): Promise<void> {
    const stream = await getStream();
    if (!stream) {
      setPhase("paused"); // no mic: typing still works
      return;
    }
    setPhase("listening");
    const heard = await recordTurn(stream);
    if (heard.kind === "cancelled") return;

    if (heard.kind === "silent") {
      silentTurnsRef.current += 1;
      if (silentTurnsRef.current >= MAX_SILENT_TURNS) {
        await speak(JODI_PAUSED);
        setPhase("paused");
        return;
      }
      await speak(JODI_STILL_LISTENING);
      return listenAndAnswer();
    }

    silentTurnsRef.current = 0;
    setPhase("thinking");
    try {
      const form = new FormData();
      form.append("file", await toWav(heard.blob), "answer.wav");
      const res = await fetch("/api/jodi-ai/listen", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not hear you");
      if (!data.transcript) {
        await speak(JODI_DIDNT_HEAR);
        return listenAndAnswer();
      }
      await handleAnswer(data.transcript);
    } catch (e) {
      setError((e as Error).message);
      setPhase("paused");
    }
  }

  // Self profile -> "நீங்க"; for a son/daughter etc. -> "அவங்க".
  // Some questions (the partner one) are rewritten from earlier answers first,
  // e.g. "you said you love cooking, should your partner help in the kitchen?".
  async function questionFor(i: number): Promise<string> {
    const q = JODI_QUESTIONS[i];
    const plain = questionText(q, whoRef.current);
    if (!q.personalize) return plain;
    setPhase("thinking");
    try {
      const r = await postJson<{ question: string }>("/api/jodi-ai/personalize", {
        field: q.field,
        answers: answersRef.current,
        isSelf: whoRef.current.isSelf,
        relation: whoRef.current.relation,
      });
      return r.question || plain;
    } catch {
      return plain;
    }
  }

  async function ask(i: number) {
    stepRef.current = i;
    followUpRef.current = null;
    retriesRef.current = 0;
    const text = await questionFor(i);
    lastQuestionRef.current = text;
    await speak(text);
    await listenAndAnswer();
  }

  // Next question not answered yet (answers given in passing are skipped).
  function nextStep(from: number): number {
    let i = from + 1;
    while (i < JODI_QUESTIONS.length && answersRef.current[JODI_QUESTIONS[i].field]) i++;
    return i;
  }

  function saveAnswer(key: string, value: string) {
    answersRef.current = { ...answersRef.current, [key]: value };
    setAnswers(answersRef.current);
  }

  async function handleAnswer(answer: string) {
    if (!answer.trim()) return;
    say("user", answer);
    transcriptRef.current.push({ q: lastQuestionRef.current, a: answer });
    setPhase("thinking");
    const step = stepRef.current;
    const q = JODI_QUESTIONS[step];
    const followUp = followUpRef.current; // answering Jodi's related follow-up?
    const pending = JODI_QUESTIONS.slice(step + 1)
      .filter((x) => !answersRef.current[x.field])
      .map((x) => x.field);
    const nextQ = JODI_QUESTIONS[nextStep(step)];
    if (!nextQ) fetchClip(JODI_OUTRO);
    else if (!nextQ.personalize) fetchClip(questionText(nextQ, whoRef.current)); // ready while we think
    try {
      const r = await postJson<{
        ok: boolean;
        value: string;
        reply: string;
        follow: string;
        also: Record<string, string>;
      }>("/api/jodi-ai/understand", {
        field: q.field,
        answer,
        isSelf: whoRef.current.isSelf,
        relation: whoRef.current.relation,
        followUp: followUp ?? undefined,
        pending,
        recent: recentRepliesRef.current,
      });

      // Unclear answer: ask again ONCE. A second unclear answer (or any reply
      // to a follow-up) is kept as said, and we move on instead of repeating.
      if (!r.ok && !followUp && retriesRef.current < 1) {
        retriesRef.current += 1;
        recentRepliesRef.current = [...recentRepliesRef.current, r.reply].slice(-4);
        await speak(r.reply);
        return listenAndAnswer();
      }
      const reply = r.ok ? r.reply : JODI_MOVE_ON;
      recentRepliesRef.current = [...recentRepliesRef.current, reply].slice(-4);
      if (r.ok && r.follow && !followUp) fetchClip(r.follow);
      await speak(reply);

      // Still unclear after asking again: leave it empty (the user can fill it
      // on register/3) rather than save something like "theriyala".
      if (r.ok) saveAnswer(followUp ? `${q.field}More` : q.field, r.value);
      // Later questions already answered in passing: don't ask them again.
      for (const [k, v] of Object.entries(r.also ?? {})) if (!answersRef.current[k]) saveAnswer(k, v);

      // A related next question built from this answer (e.g. trips -> "where?").
      if (r.ok && !followUp && r.follow) {
        followUpRef.current = r.follow;
        lastQuestionRef.current = r.follow;
        await speak(r.follow);
        return listenAndAnswer();
      }
      followUpRef.current = null;
      const next = nextStep(step);
      if (next < JODI_QUESTIONS.length) return ask(next);

      streamRef.current?.getTracks().forEach((t) => t.stop()); // mic off: all done
      streamRef.current = null;
      // Full summary of everything said, written while the outro plays.
      const summaryP = postJson<Summary>("/api/jodi-ai/summary", {
        transcript: transcriptRef.current,
        isSelf: whoRef.current.isSelf,
        relation: whoRef.current.relation,
      }).catch(() => null);
      await speak(JODI_OUTRO);
      setPhase("thinking");
      const s = await summaryP;
      saveToAboutYou(answersRef.current, s);
      // The whole conversation + summary + keywords, added to the onboarding
      // payload on register/3's submit (lib/onboarding-payload.ts).
      sessionStorage.setItem(
        "jodii:jodi-ai",
        JSON.stringify({
          conversation: transcriptRef.current,
          about_me: s?.about_me ?? "",
          daily_routine: s?.daily_routine ?? "",
          hobbies: s?.hobbies ?? [],
          personality: s?.personality ?? [],
          partner_expectations: s?.partner_expectations ?? "",
          conversation_summary: s?.conversation_summary ?? "",
          keywords: s?.keywords ?? [],
        }),
      );
      setSummary(s);
      setPhase("done");
    } catch (e) {
      setError((e as Error).message);
      setPhase("paused");
    }
  }

  async function start() {
    unlockAudio(); // must happen in this tap, before any await
    setError("");
    const reg = readRegistration();
    whoRef.current = reg.who;
    setWho(reg.who);
    getStream(); // permission prompt shows while Jodi talks
    // Fetch every opening line at once instead of one after another.
    const persona = voiceById(voiceRef.current).ta;
    [jodiGreeting(reg.who, persona), reg.recap, jodiLetsTalk(reg.who), questionText(JODI_QUESTIONS[0], reg.who)]
      .filter(Boolean)
      .forEach((t) => fetchClip(t));

    await speak(jodiGreeting(reg.who, persona));
    if (reg.details.length) {
      setMsgs((m) => [...m, { from: "details", items: reg.details }]);
      if (reg.recap) await speak(reg.recap);
    }
    await speak(jodiLetsTalk(reg.who));
    await ask(0);
  }

  // 🎤: while listening = "I'm done, send it"; when paused = listen again.
  function onMicButton() {
    if (phase === "listening") {
      finishTurnRef.current?.();
      return;
    }
    if (phase !== "paused") return;
    setError("");
    silentTurnsRef.current = 0;
    listenAndAnswer();
  }

  function onPickMic(id: string) {
    micIdRef.current = id;
    setMicId(id);
    if (cancelTurnRef.current) {
      cancelTurnRef.current(); // restart this turn on the new mic
      listenAndAnswer();
    }
  }

  // Typing works any time Jodi is waiting for an answer.
  function submitTyped(e: React.FormEvent) {
    e.preventDefault();
    if (phase !== "listening" && phase !== "paused") return;
    const t = typed.trim();
    if (!t) return;
    setTyped("");
    cancelTurnRef.current?.();
    silentTurnsRef.current = 0;
    handleAnswer(t);
  }

  const progress =
    phase === "done" ? 100 : (JODI_QUESTIONS.filter((q) => answers[q.field]).length / JODI_QUESTIONS.length) * 100;
  const canAnswer = phase === "listening" || phase === "paused";

  // Avatar: how loud Jodi / the user is right now (read every frame by the avatar).
  const speakLevel = useCallback(() => {
    const a = outAnalyserRef.current;
    if (!a || !sourceRef.current) return 0;
    const buf = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(buf);
    const rms = Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length);
    return Math.min(1, rms * 5);
  }, []);
  const micLevel = useCallback(() => micLevelRef.current, []);
  const persona = voiceById(voice); // the character the user picked
  const look = lookFor(voice);
  const mood: AvatarMood =
    phase === "done"
      ? "happy"
      : speakingNow
        ? "speaking"
        : phase === "listening"
          ? "listening"
          : phase === "thinking"
            ? "thinking"
            : "idle";
  const lastJodiLine = [...msgs].reverse().find((m) => m.from === "jodi") as { text: string } | undefined;

  return (
    <main className="mx-auto flex h-dvh flex-col bg-[#FFF8F5]" style={{ maxWidth: "var(--screen-max)" }}>
      {/* header */}
      <header className="jodi-head flex items-center gap-3 border-b border-black/5 bg-white px-4 py-3">
        <BrandWordmark height={36} />
        <div className="flex-1">
          <p className="text-sm font-semibold">ஜோடி AI</p>
          <p className="text-xs text-gray-500">Tamil voice assistant · Sarvam AI</p>
        </div>
        {phase === "listening" && (
          <span className="flex items-center gap-1 rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-700">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" /> Mic on
          </span>
        )}
      </header>
      <div className="h-1 bg-black/5">
        <div className="h-full bg-[var(--brand)] transition-all" style={{ width: `${progress}%` }} />
      </div>

      {/* Jodi, asking the questions */}
      {phase !== "start" && (
        <div className="flex items-center gap-2 border-b border-black/5 bg-gradient-to-b from-[#FFEFF3] to-[#FFF8F5] px-3 py-2">
          <div className="flex shrink-0 flex-col items-center">
            <JodiAvatar look={look} mood={mood} size={104} speakLevel={speakLevel} micLevel={micLevel} />
            <span className="-mt-1 rounded-full bg-[var(--brand)] px-2 py-0.5 text-[11px] font-semibold text-white">
              {persona.name}
            </span>
          </div>
          <div className="relative flex-1">
            <div className="absolute top-1/2 -left-2 h-3 w-3 -translate-y-1/2 rotate-45 bg-white shadow-sm" />
            <p className="relative max-h-28 overflow-y-auto rounded-2xl bg-white px-3 py-2 text-[15px] leading-snug shadow-sm">
              {mood === "listening" ? (
                <span className="text-green-700">🎧 சொல்லுங்க, கேட்டுக்கிட்டு இருக்கேன்…</span>
              ) : mood === "thinking" ? (
                <span className="text-gray-500">ம்ம்… யோசிக்கிறேன் 🤔</span>
              ) : (
                <>
                  {lastJodiLine?.text ?? "…"}
                  {lastJodiLine && (
                    <button
                      onClick={() => replay(lastJodiLine.text)}
                      aria-label="Play Jodi's voice again"
                      title="Play again"
                      className="ml-1 align-middle text-sm text-gray-500"
                    >
                      🔊
                    </button>
                  )}
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* chat */}
      <section className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {phase === "start" && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-1">
              <JodiAvatar look={look} mood={previewing ? "speaking" : "idle"} size={160} speakLevel={speakLevel} />
            </div>
            <h1 className="mb-1 text-xl font-semibold">வணக்கம்! நான் {persona.ta}</h1>
            <p className="mb-4 text-sm text-gray-600">
              Just talk, no buttons. I&apos;ll ask a few questions in Tamil and fill your &ldquo;About
              you&rdquo; page.
            </p>
            <p className="mb-2 text-xs font-medium text-gray-700">
              யார் கூட பேசணும்? தட்டினா பேசுவாங்க · Pick who you want to talk to
            </p>
            <div className="mb-5 grid w-full grid-cols-3 gap-2">
              {JODI_VOICES.map((v) => {
                const picked = voice === v.id;
                return (
                  <button
                    key={v.id}
                    onClick={async () => {
                      setVoice(v.id);
                      voiceRef.current = v.id;
                      unlockAudio();
                      setPreviewing(v.id);
                      await play(jodiVoiceSample(v), v.id);
                      setPreviewing((p) => (p === v.id ? "" : p));
                    }}
                    aria-pressed={picked}
                    aria-label={`${v.name}, ${v.gender} voice`}
                    className={`flex flex-col items-center rounded-2xl border bg-white pt-1 pb-1.5 transition ${
                      picked ? "border-[var(--brand)] ring-2 ring-[var(--brand)]/30" : "border-[var(--border-default)]/60"
                    }`}
                  >
                    <JodiAvatar look={lookFor(v.id)} mood={previewing === v.id ? "speaking" : "idle"} size={68} speakLevel={previewing === v.id ? speakLevel : undefined} />
                    <span className={`text-xs font-medium ${picked ? "text-[var(--brand)]" : "text-gray-800"}`}>
                      {previewing === v.id ? "🔊 " : ""}
                      {v.name}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={start}
              className="h-[var(--cta-height)] w-full rounded-[var(--radius-button)] bg-[var(--brand)] font-medium text-white"
            >
              தொடங்கலாம் · Start
            </button>
            <p className="mt-2 text-xs text-gray-500">Allow the microphone when the browser asks.</p>
          </div>
        )}

        {msgs.map((m, i) =>
          // Jodi's newest line is in the avatar's bubble above; don't show it twice.
          m === lastJodiLine && phase !== "done" ? null : m.from === "details" ? (
            <div key={i} className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="mb-2 text-sm font-semibold">✅ நீங்க கொடுத்த விவரங்கள் · Your details</p>
              <dl className="space-y-1.5 text-sm">
                {m.items.map((d) => (
                  <div key={d.label} className="flex justify-between gap-4">
                    <dt className="text-gray-500">{d.label}</dt>
                    <dd className="text-right font-medium">{d.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : (
            <div key={i} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}>
              <p
                className={`max-w-[80%] rounded-2xl px-4 py-2 text-[15px] leading-relaxed ${
                  m.from === "user" ? "rounded-br-sm bg-[var(--brand)] text-white" : "rounded-bl-sm bg-white shadow-sm"
                }`}
              >
                {m.text}
              </p>
              {m.from === "jodi" && (
                <button
                  onClick={() => replay(m.text)}
                  aria-label="Play Jodi's voice again"
                  title="Play again"
                  className="ml-1 self-end rounded-full p-1.5 text-base text-gray-500 hover:bg-black/5"
                >
                  🔊
                </button>
              )}
            </div>
          ),
        )}

        {phase === "done" && (
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="mb-3 font-semibold">About {who.name || "you"}</p>
            {summary ? (
              <div className="space-y-3 text-sm">
                {(
                  [
                    ["About me", summary.about_me],
                    ["Daily routine", summary.daily_routine],
                  ] as const
                ).map(([label, text]) =>
                  text ? (
                    <div key={label}>
                      <p className="text-xs font-medium text-gray-500">{label}</p>
                      <p className="leading-relaxed">{text}</p>
                    </div>
                  ) : null,
                )}
                {(
                  [
                    ["Hobbies", summary.hobbies],
                    ["Personality", summary.personality],
                  ] as const
                ).map(([label, list]) =>
                  list.length ? (
                    <div key={label}>
                      <p className="mb-1 text-xs font-medium text-gray-500">{label}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {list.map((x) => (
                          <span key={x} className="rounded-full bg-[var(--brand)]/10 px-2.5 py-0.5 text-xs font-medium text-[var(--brand)]">
                            {x}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null,
                )}
                {summary.partner_expectations && (
                  <div>
                    <p className="text-xs font-medium text-gray-500">Partner expectations</p>
                    <p className="leading-relaxed">{summary.partner_expectations}</p>
                  </div>
                )}
              </div>
            ) : (
            <dl className="space-y-2 text-sm">
              {JODI_QUESTIONS.map((q) => (
                <div key={q.field} className="flex justify-between gap-4">
                  <dt className="text-gray-500">{q.label}</dt>
                  <dd className="text-right font-medium">
                    {answers[q.field] ?? "—"}
                    {answers[`${q.field}More`] && (
                      <span className="block text-xs font-normal text-gray-500">{answers[`${q.field}More`]}</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            )}
            {/* saves the whole profile (POST /api/onboarding), then the story video */}
            <button
              type="button"
              onClick={saveProfile}
              disabled={saving}
              className="mt-4 flex h-[var(--cta-height)] w-full items-center justify-center rounded-[var(--radius-button)] bg-[var(--brand)] font-medium text-white disabled:opacity-60"
            >
              {saving ? "சேவ் ஆகுது… · Saving…" : <>பாத்துட்டு சேவ் பண்ணுங்க · Review &amp; save</>}
            </button>
            {saveError && (
              <p role="alert" className="mt-2 text-center text-sm text-[var(--color-error)]">
                {saveError}
              </p>
            )}
          </div>
        )}
        <div ref={endRef} />
      </section>

      {/* controls */}
      {phase !== "start" && phase !== "done" && (
        <footer className="border-t border-black/5 bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          {error && <p className="mb-2 text-center text-xs text-[var(--color-error)]">{error}</p>}
          {voiceBlocked && (
            <button
              onClick={() => replay(lastSpoken)}
              className="mb-2 w-full rounded-[var(--radius-button)] bg-amber-100 py-2 text-sm font-medium text-amber-900"
            >
              🔊 Tap to turn on Jodi&apos;s voice
            </button>
          )}
          <div className="mb-2 flex items-center justify-center gap-3">
            <p className="text-xs text-gray-500">{STATUS[phase]}</p>
            {speakingNow && (
              <button
                onClick={stopSpeaking}
                className="rounded-full border border-[var(--border-default)] px-3 py-0.5 text-xs text-gray-700"
              >
                ⏭ Skip
              </button>
            )}
          </div>
          {phase === "listening" && (
            <div className="mb-3 h-2 overflow-hidden rounded-full bg-black/10" aria-label="Mic level">
              <div
                className="h-full rounded-full bg-green-500 transition-[width] duration-75"
                style={{ width: `${Math.round(level * 100)}%` }}
              />
            </div>
          )}
          {mics.length > 0 && (
            <label className="mb-3 flex items-center gap-2 text-xs text-gray-600">
              <span aria-hidden>🎧</span>
              <select
                value={micId}
                onChange={(e) => onPickMic(e.target.value)}
                className="flex-1 truncate rounded-md border border-[var(--border-default)] bg-white px-2 py-1"
              >
                {mics.map((m, i) => (
                  <option key={m.deviceId} value={m.deviceId}>
                    {m.label || `Microphone ${i + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex items-center gap-3">
            <form onSubmit={submitTyped} className="flex-1">
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                disabled={!canAnswer}
                placeholder="Type instead…"
                className="h-11 w-full rounded-full border border-[var(--border-default)] px-4 text-sm outline-none focus:border-[var(--border-active)] disabled:bg-[var(--disabled-bg)]"
              />
            </form>
            <button
              onClick={onMicButton}
              disabled={!canAnswer}
              aria-label={phase === "listening" ? "Done speaking, send now" : "Listen again"}
              title={phase === "listening" ? "Done, send now" : "Listen again"}
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-2xl text-white shadow-md transition disabled:opacity-40 ${
                phase === "listening" ? "animate-pulse bg-green-600" : "bg-[var(--brand)]"
              }`}
            >
              {phase === "listening" ? "✓" : "🎤"}
            </button>
          </div>
        </footer>
      )}
    </main>
  );
}
