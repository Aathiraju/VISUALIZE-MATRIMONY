# Vision Jodii: lite onboarding

A mobile-first matrimony onboarding app built for a hackathon. People sign up by
answering short questions while a live animated story builds up as they go, then tell
their story to **Jodi AI** (a Tamil voice assistant), add a photo, and get an
AI-generated **intro video** of themselves. In Matches they can watch other people's
films, like them, and **merge** two people's videos into one "together" film.

Built with **Next.js 16** (App Router), **React 19**, **three.js** and **Tailwind CSS 4**.

---

## What's inside

| Screen | Route | What it does |
| --- | --- | --- |
| Sign up | `/register/1` → `/register/2` | Mobile number + OTP, then one question per screen (name, DOB, religion, education, job, city…) with a live 2D / 3D story preview that redraws with each answer. |
| Intro style | (sheet on `/register/1`) | Choose an **animated** intro video (2D or 3D) or **record your own** video. |
| Record intro | `/record-intro` | Guided self-recording with on-screen prompts, then preview and save (kept in the browser). |
| Photo | `/photo` | Upload a profile photo or take a selfie with the camera. |
| Jodi AI | `/jodi-ai` | Voice chat in spoken Tamil / Tanglish. Jodi asks about routine, hobbies, personality and partner expectations, then writes the "About you" section for review. |
| Intro video | `/intro-video` | Sends the profile to the backend and shows progress (45 s ring) until the AI intro film is ready, then plays it. |
| Done | `/done` | Finish screen. Plays the user's recorded video if they made one. |
| Matches | `/matches` | Full-screen reel feed of the other gender's films and profiles: like, WhatsApp, Merge (2D / 3D together film). |
| Liked | `/matches/liked` | "Liked by me" and "Liked you" tabs. Film cards have View profile, Make a reel (request → pending → watch) and Merge. |
| Profile | `/matches/[id]`, `/matches/liked/[jobId]` | Full profile view. |
| Upgrade, Menu | `/upgrade`, `/menu` | Membership plans and settings. |

Every page has a back button. `/` redirects to `/register/1`.

### Jodi AI in short

- Speech-to-text: Sarvam `saarika:v2.5` (Tamil, English and Tanglish).
- Understanding answers, follow-up questions, skipping questions already answered,
  writing the summary: Sarvam `sarvam-105b-conversations`.
- Jodi's voice: Sarvam `bulbul:v3`, with 9 voices, each with its own animated,
  lip-synced character.
- Questions adapt to who the profile is for ("neenga", "unga paiyan", "unga ponnu").
- The API key stays on the server (`app/api/jodi-ai/*` routes); the browser never sees it.

---

## Run it locally

### 1. Prerequisites

- **Node.js 20 or newer** (tested with Node 22) and npm
- A **Sarvam AI API key** (https://www.sarvam.ai) for Jodi AI and the Tamil voice-over
- Optional: the **backend** (FastAPI + Postgres, run with Docker) for the AI intro
  videos, Matches films and Merge. Without it, sign-up, photo and Jodi AI still work;
  the video steps show an error or an empty list.

### 2. Get the code and install

```bash
git clone https://github.com/sujith10-dev/Bharat-JODII-lite-onboarding.git
cd Bharat-JODII-lite-onboarding
npm install
```

### 3. Add your keys

Copy the example file and fill in your key:

```bash
cp .env.example .env.local
```

```ini
# .env.local (never commit this file: .env* is git-ignored)
SARVAM_API_KEY=your-sarvam-key
```

Optional settings (all have defaults):

| Variable | Default | Used for |
| --- | --- | --- |
| `ONBOARDING_API_BASE` | `http://localhost:8000` | Backend for jobs, profiles and together films (called by the Next.js server) |
| `ONBOARDING_API_URL` | `http://localhost:8000/api/onboarding` | Where the profile is submitted |
| `NEXT_PUBLIC_ONBOARDING_API_BASE` | `http://localhost:8000` | Backend address the **browser** uses to play `/watch/...` films |
| `GEMINI_API_KEY` | none | Fallback voice-over if no Sarvam key is set |
| `SARVAM_TTS_MODEL`, `SARVAM_PACE`, `SARVAM_SPEAKER_*` | `bulbul:v3`, `0.92`, built-in voices | Voice-over tuning |

### 4. Start the app

```bash
npm run dev
```

Open **http://localhost:3000** on your laptop. It opens on the sign-up screen. Use
the browser's device toolbar (phone size) for the intended look.

To try it on a phone on the same Wi-Fi, open `http://<your-laptop-ip>:3000`. The
camera and microphone (selfie, recording, Jodi AI) need a secure page, so on a phone
use HTTPS:

```bash
npx next dev --experimental-https
```

> **Windows:** the `dev` script sets `NODE_USE_SYSTEM_CA=1` in the Unix way. On
> Windows run `npx next dev` instead (or `set NODE_USE_SYSTEM_CA=1 && npx next dev`
> in cmd).

### 5. (Optional) Start the backend

The intro videos, the Matches films and Merge come from the separate backend
(FastAPI + LangGraph + Postgres). In the backend folder:

```bash
docker compose up
```

It serves on `http://localhost:8000`. The app only talks to it through its own
`/api/*` routes, so there are no CORS problems.

### Other commands

```bash
npm run typecheck   # TypeScript check
npm run build       # production build
npm start           # run the production build (after build)
```

---

## Project layout

```
app/
  register/        sign-up wizard (pages 1-3), OTP, intro-style sheet
  record-intro/    self-recorded intro video
  photo/           photo upload + selfie camera
  jodi-ai/         Jodi AI voice chat and avatars
  intro-video/     backend video progress + player
  done/            finish screen
  matches/         reel feed, liked tabs, profiles, merge, reels
  upgrade/ menu/   membership and settings
  api/             server routes: jodi-ai, tts, onboarding, jobs, profiles, together, photo…
  animation.html, animation-3d.html   the 2D / 3D story players (served at /story)
lib/               payload builder, Sarvam client, storage helpers, questions
public/            images, avatars, sample videos
```

Sign-up answers are kept in the browser's `sessionStorage` (keys start with `jodii:`)
until the profile is submitted, so a fresh tab starts a fresh sign-up.

---

## Notes

- This is a hackathon demo: no SMS is sent (any 4-digit OTP works), and photo / recorded-video uploads stay
  in the browser.
- Third-party asset licences are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
