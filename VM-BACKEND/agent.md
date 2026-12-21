# FastAPI Backend Specification — AI Matchmaking Video Platform

> **Scope of this document:** Phase 1 (Foundation) plus the API contracts and extension points that Phases 2–5 will plug into. It is written so you (or Claude Code) can build the backend step by step, with a working, testable checkpoint after every step.
>
> **Status legend used below**
> - ✅ **Decided** — build it this way.
> - 🧪 **Assumption — must test** — reasonable choice, but verify before relying on it.
> - 🔍 **Verify before integrating** — external API details, pricing, and retention policies change; check current docs first.

---

## What We Are Building

### The product in one sentence

An AI matchmaking platform that turns two people's profile information into **two personal introduction videos** and **one cinematic "imaginary life together" video**, all narrated in **Tamil or Tanglish**.

### Example: Arun and Kavitha

Arun and Kavitha each register and tell us about themselves:

- Their daily routine and lifestyle
- A personal introduction
- Personality, interests and hobbies
- What they expect from a life partner
- Optionally, profile photos and a Tamil/Tanglish voice recording

From this, the platform produces three videos:

| Video | What it shows | Length | Needs |
|---|---|---|---|
| **1. Arun's introduction** | His day, hobbies, personality and interests, told as a short story | 45–60 s | Arun's profile only |
| **2. Kavitha's introduction** | The same for Kavitha | 45–60 s | Kavitha's profile only |
| **3. Their imaginary life together** ⭐ | A short cinematic story of how a life together *might* look | 45–60 s | Both profiles + **both people's explicit consent** |

### The couple video is the core feature

The couple video is not a slideshow of profile facts. It is a short story built from what the two people share and how they differ:

- **Both love travel** → a scene of them on a trip together.
- **Arun cooks, Kavitha loves music** → an evening where he cooks while she sings.
- **Different hobbies** → a creative scene showing how they make room for each other's interests.

> ⚠️ **Non-negotiable framing:** the couple video is an AI-generated **imaginary scenario**. It is never presented as a prediction, a compatibility score, or a guaranteed outcome. Every couple video carries a visible disclaimer, and the API returns that disclaimer text alongside the video.

### How a video gets made

The platform uses an "audio first" approach. The Tamil voice-over is created first, and the visuals are then cut to fit it exactly.

```
Profile ──▶ AI understands the person ──▶ Tamil script split into 2–4 scenes
        ──▶ Tamil voice-over per scene ──▶ measure real audio length
        ──▶ AI video clip per scene, sized to that length
        ──▶ check each clip ──▶ stitch into one MP4 ──▶ final quality check
```

If one scene fails, only that scene is regenerated.

### Product rules that shape the backend

1. **Intro videos are independent.** Arun's video is generated when Arun finishes his profile. It does not wait for anyone else.
2. **Couple videos need mutual opt-in.** Both people must agree to that specific pairing before anything is generated.
3. **No invented facts.** Videos use only what the person actually told us.
4. **Don't regenerate unnecessarily.** Existing videos are reused until the relevant profile data changes or the user asks for a new one.
5. **Private by default.** A couple video is visible only to those two people, and it is deleted if either one withdraws consent.

### Where this document fits

This spec covers the **FastAPI backend**: the API the website talks to, the background worker that runs the AI pipeline, the database, and storage. The AI services (Gemini for scripts, Sarvam for Tamil voice, Wan for video) are plugged in phase by phase. Until each service is connected, a free mock version is used in its place.

---

## 0. Decision Record: How Characters Appear (Option A / B / C)

### Plain-language summary

Showing a person's real face in a video they didn't film is powerful but risky. Showing a fictional character is safe and cheap but less personal. The couple video is the riskiest part, because it shows **two real people in an imagined relationship** — if either person didn't agree, or if the video leaks, real harm can follow.

### Comparison

| Criterion | A: Real photos (photoreal likeness) | B: Fictional AI characters | C: Support both |
|---|---|---|---|
| Emotional impact | Highest | Medium | Highest when opted in |
| Privacy / misuse risk | High (deepfake-like output of real people) | Low | Controlled by consent |
| Identity consistency across scenes | Hard — faces drift between clips 🧪 | Easier — you control the character sheet | Two code paths |
| Cost per video | Higher (reference conditioning, more re-rolls on failed likeness) 🧪 | Lower | Varies |
| Legal / compliance load | High: biometric-like data, consent records, India DPDP Act 2023 obligations, synthetic-media labelling rules 🔍 | Lower | High, but isolated |
| Time to first prototype | Slow | Fast | Slow if built all at once |

### ✅ Decision

**Design for Option C, build Option B first.**

1. The data model and API support three character modes from day one (`fictional`, `stylized_likeness`, `photoreal_likeness`), so nothing needs to be redesigned later.
2. The prototype implements **only `fictional`**. This lets you prove the full pipeline (script → Tamil audio → scenes → stitched MP4) without handling photos at all.
3. `stylized_likeness` (an illustrated/animated character *inspired by* the photo — hair, skin tone, glasses — not a photoreal face) is the recommended next step. It gives most of the personal feel with much lower misuse risk.
4. `photoreal_likeness` stays disabled behind a feature flag until consent flows, access control, watermarking, deletion, and a legal review are complete.
5. **Couple video rule:** the couple video may never use a *more realistic* mode than **either** person consented to. If Arun allows photoreal but Kavitha only allows fictional, the couple video uses fictional for both.

---

## 1. Architecture Overview

### Plain-language version

The website sends profile data to the API. The API saves it and immediately answers "got it, here is your job number." A separate background worker does the slow AI work (minutes, not seconds). The website keeps asking "is job 42 done yet?" until the video is ready.

### Engineering version

```
┌──────────────┐   HTTPS/JSON   ┌───────────────────────┐
│ Next.js UI   │ ─────────────▶ │ FastAPI (api process)  │
└──────────────┘ ◀── job id ─── │  - validation, auth    │
       ▲  poll /jobs/{id}       │  - consent checks      │
       │                        │  - enqueue jobs        │
       │                        └─────────┬──────────────┘
       │                                  │ enqueue (Redis)
       │                        ┌─────────▼──────────────┐
       │                        │ Worker process (arq)   │
       │                        │  runs LangGraph graph   │
       │                        │  ┌───────────────────┐ │
       │                        │  │ Provider adapters │─┼──▶ Gemini / Sarvam / Wan …
       │                        │  └───────────────────┘ │
       │                        └─────────┬──────────────┘
       │                                  │
       │            ┌─────────────────────┼─────────────────┐
       │            ▼                     ▼                 ▼
       │      PostgreSQL            Object storage      LangGraph
       └────  (profiles, jobs,      (local dir → S3)    checkpoints
               scenes, costs)       audio/clips/MP4     (Postgres)
```

**Key principles**

- ✅ The API process **never** calls video/TTS models directly. Long work happens only in the worker.
- ✅ Every external AI service sits behind an **interface** (`LLMProvider`, `TTSProvider`, `ImageProvider`, `VideoProvider`, `LipSyncProvider`). Each has a `Mock*` implementation so the full pipeline runs locally for free.
- ✅ Scenes are first-class database rows. A failed scene is retried alone.
- ✅ Storage goes through a `Storage` interface: `LocalStorage` for development, `S3Storage` for production.

### Why arq + Redis for the job queue?

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| FastAPI `BackgroundTasks` | Zero setup | Dies with the API process, no retries, blocks scaling | ❌ Not for video jobs |
| Celery + Redis | Mature, huge ecosystem | Sync-first, heavier config | OK alternative |
| **arq + Redis** | Async-native (matches FastAPI/httpx), simple, built-in retries | Smaller community | ✅ Prototype choice |
| Cloud queue (SQS + workers) | Managed, scales | More infra work | Phase 7 option |

The queue is hidden behind a `JobQueue` interface, so switching later is a contained change.

---

## 2. Project Structure

```
matchmaking-video/
├── pyproject.toml
├── .env.example
├── docker-compose.yml            # postgres + redis for local dev
├── alembic.ini
├── alembic/
│   └── versions/
├── app/
│   ├── main.py                   # FastAPI app factory, router registration
│   ├── config.py                 # pydantic-settings, reads env vars
│   ├── api/
│   │   ├── deps.py               # DB session, current_user, permission helpers
│   │   └── v1/
│   │       ├── health.py
│   │       ├── profiles.py
│   │       ├── consents.py
│   │       ├── photos.py
│   │       ├── couples.py
│   │       ├── jobs.py
│   │       └── videos.py
│   ├── schemas/                  # Pydantic request/response models (API contract)
│   │   ├── profile.py
│   │   ├── consent.py
│   │   ├── couple.py
│   │   ├── job.py
│   │   └── video.py
│   ├── db/
│   │   ├── base.py               # SQLAlchemy declarative base
│   │   ├── session.py            # async engine + session factory
│   │   └── models.py             # ORM tables
│   ├── services/                 # business logic, no HTTP here
│   │   ├── profile_service.py
│   │   ├── consent_service.py
│   │   ├── job_service.py
│   │   ├── fingerprint.py        # cache keys for "avoid regeneration"
│   │   └── access_control.py
│   ├── pipeline/                 # LangGraph lives here
│   │   ├── state.py              # graph state schemas
│   │   ├── graph_individual.py
│   │   ├── graph_couple.py
│   │   └── nodes/
│   │       ├── profile_understanding.py
│   │       ├── personal_story_generation.py
│   │       ├── couple_understanding.py
│   │       ├── couple_story_generation.py
│   │       ├── audio_generation.py
│   │       ├── timeline_planner.py
│   │       ├── video_generation.py
│   │       ├── video_validation.py
│   │       ├── ffmpeg_stitcher.py
│   │       └── final_quality_check.py
│   ├── providers/
│   │   ├── base.py               # Protocol interfaces
│   │   ├── mock.py               # free local implementations
│   │   ├── gemini.py             # Phase 2
│   │   ├── sarvam.py             # Phase 3
│   │   └── wan.py                # Phase 4
│   ├── storage/
│   │   ├── base.py
│   │   ├── local.py
│   │   └── s3.py
│   ├── media/
│   │   └── ffmpeg.py             # ffprobe duration, concat, mux
│   └── worker/
│       ├── settings.py           # arq WorkerSettings
│       └── tasks.py              # run_individual_job, run_couple_job, retry_scene
└── tests/
    ├── conftest.py
    ├── test_profiles.py
    ├── test_consent_rules.py
    ├── test_jobs.py
    └── test_pipeline_mock.py
```

---

## 3. Dependencies

🧪 Use version **ranges** below and pin exact versions in a lock file (`uv lock` or `pip-tools`) after the first successful install. Check each library's changelog before upgrading — LangGraph in particular evolves quickly.

```toml
[project]
name = "matchmaking-video"
requires-python = ">=3.11"
dependencies = [
  "fastapi>=0.115",
  "uvicorn[standard]>=0.30",
  "pydantic>=2.7",
  "pydantic-settings>=2.3",
  "sqlalchemy[asyncio]>=2.0",
  "asyncpg>=0.29",
  "alembic>=1.13",
  "arq>=0.26",
  "redis>=5.0",
  "httpx>=0.27",
  "tenacity>=8.3",            # retries with backoff for provider calls
  "langgraph>=0.2",
  "langgraph-checkpoint-postgres>=2.0",  # 🔍 confirm package name/version
  "boto3>=1.34",
  "python-multipart>=0.0.9",  # file uploads
  "structlog>=24.1",
]

[project.optional-dependencies]
dev = ["pytest>=8", "pytest-asyncio>=0.23", "ruff", "mypy"]
```

System dependency: **FFmpeg + FFprobe** installed on the worker machine (`ffmpeg -version` must work).

---

## 4. Environment Variables

Never hardcode secrets. Commit only `.env.example`.

```dotenv
# --- App ---
APP_ENV=development              # development | staging | production
API_BASE_URL=http://localhost:8000
SECRET_KEY=change-me             # for signing tokens / URLs
ENABLE_PHOTOREAL_LIKENESS=false  # feature flag, keep false
ENABLE_STYLIZED_LIKENESS=false

# --- Database / Queue ---
DATABASE_URL=postgresql+asyncpg://app:app@localhost:5432/matchmaking
REDIS_URL=redis://localhost:6379/0

# --- Storage ---
STORAGE_BACKEND=local            # local | s3
LOCAL_STORAGE_DIR=./data
S3_BUCKET=
S3_REGION=ap-south-1             # Mumbai — keeps data in India
SIGNED_URL_TTL_SECONDS=900

# --- Providers (mock until each phase) ---
LLM_PROVIDER=mock                # mock | gemini
TTS_PROVIDER=mock                # mock | sarvam
VIDEO_PROVIDER=mock              # mock | wan
GEMINI_API_KEY=
SARVAM_API_KEY=
VIDEO_API_KEY=

# --- Pipeline limits ---
TARGET_MIN_SECONDS=45
TARGET_MAX_SECONDS=60
MAX_SCENES=4
MAX_SCENE_RETRIES=2
PIPELINE_VERSION=v1              # bump to invalidate caches when prompts change
```

---

## 5. Data Model

### 5.1 Enums

```python
class CharacterMode(str, Enum):
    FICTIONAL = "fictional"
    STYLIZED_LIKENESS = "stylized_likeness"
    PHOTOREAL_LIKENESS = "photoreal_likeness"

class NarrationLanguage(str, Enum):
    TAMIL = "ta"
    TANGLISH = "ta-en"

class JobType(str, Enum):
    INDIVIDUAL_INTRO = "individual_intro"
    COUPLE_STORY = "couple_story"

class JobStatus(str, Enum):
    QUEUED = "queued"
    RUNNING = "running"
    PARTIALLY_FAILED = "partially_failed"  # some scenes failed, retryable
    FAILED = "failed"
    SUCCEEDED = "succeeded"
    CANCELLED = "cancelled"

class SceneStatus(str, Enum):
    PENDING = "pending"
    AUDIO_READY = "audio_ready"
    VIDEO_GENERATING = "video_generating"
    VIDEO_READY = "video_ready"
    VALIDATED = "validated"
    FAILED = "failed"
```

### 5.2 Tables

| Table | Purpose | Key columns |
|---|---|---|
| `users` | Account | `id`, `email`, `created_at` |
| `profiles` | What the person told us | `id`, `user_id`, `display_name`, `gender`, `age`, `city`, `intro_text`, `daily_routine`, `hobbies` (JSONB list), `personality_traits` (JSONB list), `partner_expectations`, `narration_language`, `voice_input_path` (nullable), `updated_at` |
| `profile_insights` | LLM output from `profile_understanding` | `profile_id`, `insights` (JSONB), `source_fingerprint`, `pipeline_version` |
| `consents` | Every consent, versioned, never overwritten | `id`, `user_id`, `consent_type`, `granted` (bool), `policy_version`, `created_at` |
| `photos` | Uploaded images (only if consented) | `id`, `profile_id`, `storage_key`, `purpose`, `deleted_at` |
| `couples` | A pairing of two profiles | `id`, `profile_a_id`, `profile_b_id` (stored with `a < b`), `status` |
| `couple_consents` | Each person's yes for *this specific* pairing | `couple_id`, `user_id`, `granted`, `character_mode_max`, `created_at` |
| `jobs` | One generation run | `id`, `type`, `status`, `subject_profile_id` / `couple_id`, `input_fingerprint`, `character_mode`, `error`, `created_at`, `finished_at` |
| `scenes` | One clip in a job | `id`, `job_id`, `index`, `narration_text`, `visual_prompt`, `audio_key`, `audio_duration_s`, `video_key`, `status`, `attempts`, `error` |
| `videos` | Final MP4 | `id`, `job_id`, `storage_key`, `duration_s`, `resolution`, `is_ai_disclaimer_burned_in` |
| `cost_events` | Per-call spend tracking | `id`, `job_id`, `scene_id` (nullable), `provider`, `operation`, `units`, `unit_type`, `estimated_cost_usd`, `created_at` |

### 5.3 Consent types

```python
class ConsentType(str, Enum):
    PROFILE_PROCESSING = "profile_processing"          # required for anything
    THIRD_PARTY_AI_PROCESSING = "third_party_ai"       # sending text to Gemini/Sarvam etc.
    PHOTO_STORAGE = "photo_storage"
    STYLIZED_LIKENESS = "stylized_likeness"
    PHOTOREAL_LIKENESS = "photoreal_likeness"
    VOICE_INPUT_PROCESSING = "voice_input_processing"
```

Consent rows are **append-only**. Current consent = latest row per `(user_id, consent_type)`. Withdrawing consent must trigger the deletion/invalidation rules in §9.

---

## 6. Pydantic Schemas (API Contract)

These are the shapes the frontend relies on. Keep them stable; version the API (`/api/v1`) if they must change.

```python
class ProfileCreate(BaseModel):
    display_name: str = Field(min_length=1, max_length=60)
    age: int = Field(ge=18, le=100)           # adults only
    city: str | None = None
    intro_text: str = Field(min_length=20, max_length=2000)
    daily_routine: str = Field(max_length=2000)
    hobbies: list[str] = Field(max_length=15)
    personality_traits: list[str] = Field(default_factory=list, max_length=10)
    partner_expectations: str = Field(max_length=2000)
    narration_language: NarrationLanguage = NarrationLanguage.TAMIL

class ProfileRead(ProfileCreate):
    id: UUID
    updated_at: datetime
    has_intro_video: bool

class ConsentUpdate(BaseModel):
    consent_type: ConsentType
    granted: bool
    policy_version: str

class CoupleCreate(BaseModel):
    other_profile_id: UUID

class CoupleConsentUpdate(BaseModel):
    granted: bool
    character_mode_max: CharacterMode = CharacterMode.FICTIONAL

class JobCreateResponse(BaseModel):
    job_id: UUID
    status: JobStatus
    reused_existing_video: bool = False       # true when cache hit

class SceneRead(BaseModel):
    index: int
    status: SceneStatus
    audio_duration_s: float | None
    attempts: int
    error: str | None

class JobRead(BaseModel):
    job_id: UUID
    type: JobType
    status: JobStatus
    progress_pct: int
    scenes: list[SceneRead]
    video_id: UUID | None
    error: str | None

class VideoAccess(BaseModel):
    video_id: UUID
    url: str            # short-lived signed URL
    expires_at: datetime
    disclaimer: str | None   # always set for couple videos
```

---

## 7. API Endpoints

All routes are under `/api/v1`. All except `/health` require authentication. For the prototype, a simple bearer-token stub is fine (🧪); replace with a real auth provider in Phase 6.

| Method | Path | What it does | Key rules |
|---|---|---|---|
| GET | `/health` | Liveness + DB/Redis check | No auth |
| POST | `/profiles` | Create my profile | Requires `profile_processing` consent |
| GET | `/profiles/me` | Read my profile | Owner only |
| PUT | `/profiles/me` | Update my profile | Recomputes fingerprint; marks old videos stale (does **not** auto-regenerate) |
| DELETE | `/profiles/me` | Delete profile + photos + videos | Hard delete media; see §9 |
| PUT | `/consents` | Grant / withdraw a consent | Append-only |
| GET | `/consents` | Current consent state | Owner only |
| POST | `/profiles/me/photos` | Upload a photo | 403 unless `photo_storage` consent; max size + type checks; strip EXIF |
| DELETE | `/profiles/me/photos/{id}` | Delete a photo | Removes from storage immediately |
| POST | `/profiles/me/videos/intro` | Start intro video job | Returns existing video if fingerprint unchanged (unless `?force=true`) |
| POST | `/couples` | Propose a pairing | Creates `couples` row; no generation yet |
| PUT | `/couples/{id}/consent` | My yes/no for this pairing | Only the two members |
| POST | `/couples/{id}/videos` | Start couple video job | **409** unless both members granted couple consent and `third_party_ai` |
| GET | `/jobs/{id}` | Job + scene status (polling) | Only job participants |
| POST | `/jobs/{id}/scenes/{index}/retry` | Regenerate one scene | Only if job `partially_failed`; respects `MAX_SCENE_RETRIES` |
| POST | `/jobs/{id}/cancel` | Cancel a running job | Participants only |
| GET | `/videos/{id}` | Get a signed playback URL | See access rules below |

### Video access rules (`services/access_control.py`)

- **Intro video:** the owner; and, later, people the owner chose to share with.
- **Couple video:** **only** the two people in the couple, and only while **both** consents are still active. If either withdraws, access is revoked for both and the file is deleted.
- Never return a public, permanent S3 URL. Always a signed URL with a short TTL.

### Polling guidance for the frontend

Poll `GET /jobs/{id}` every 3–5 seconds with backoff to 15 seconds. (Server-sent events or WebSockets can replace polling in Phase 6.)

---

## 8. Job Lifecycle & LangGraph Integration

### 8.1 Flow of a request

```
POST /profiles/me/videos/intro
  └─▶ job_service.create_intro_job()
        1. compute input_fingerprint
        2. if a SUCCEEDED job with same fingerprint exists and not force → return it (cache hit)
        3. insert jobs row (QUEUED)
        4. enqueue arq task run_individual_job(job_id)
        5. return job_id immediately (HTTP 202)

Worker: run_individual_job(job_id)
  └─▶ build initial graph state from DB
  └─▶ graph.ainvoke(state, config={"configurable": {"thread_id": str(job_id)}})
        (Postgres checkpointer → a crashed job resumes from the last completed node)
  └─▶ persist scenes / video / cost_events; set final job status
```

### 8.2 Graph state (`pipeline/state.py`)

```python
class SceneState(BaseModel):
    index: int
    narration_text: str               # Tamil / Tanglish
    visual_prompt: str                # English, for the video model
    audio_key: str | None = None
    audio_duration_s: float | None = None   # measured by ffprobe, never estimated
    video_key: str | None = None
    status: SceneStatus = SceneStatus.PENDING
    attempts: int = 0
    error: str | None = None

class IndividualGraphState(BaseModel):
    job_id: UUID
    profile_id: UUID
    character_mode: CharacterMode
    language: NarrationLanguage
    profile_input: dict               # only the fields the user allowed
    insights: dict | None = None
    script: str | None = None
    scenes: list[SceneState] = []
    final_video_key: str | None = None
    qc_report: dict | None = None
    errors: list[str] = []

class CoupleGraphState(BaseModel):
    job_id: UUID
    couple_id: UUID
    character_mode: CharacterMode     # = min(mode allowed by A, mode allowed by B)
    language: NarrationLanguage
    insights_a: dict
    insights_b: dict                  # reused from profile_insights when fresh
    couple_analysis: dict | None = None
    script: str | None = None
    scenes: list[SceneState] = []
    final_video_key: str | None = None
    qc_report: dict | None = None
    errors: list[str] = []
```

### 8.3 Node contracts

| Node | Input | Output | Notes |
|---|---|---|---|
| `profile_understanding` | `profile_input` | `insights` (structured JSON) | Must only use provided facts; record `evidence` field per trait to prevent invention |
| `personal_story_generation` | `insights` | `script`, `scenes[]` (2–4) | Tamil narration + English `visual_prompt` per scene |
| `couple_understanding` | `insights_a`, `insights_b` | `couple_analysis` (shared, different, balance ideas) | No compatibility score shown to users |
| `couple_story_generation` | `couple_analysis` | `script`, `scenes[]` | Framed as imaginary, light, respectful |
| `audio_generation` | `scenes[].narration_text` | `audio_key`, `audio_duration_s` | ffprobe measures duration |
| `timeline_planner` | durations | adjusted scene plan | If total < 45 s or > 60 s → loop back to story node with feedback (max 2 loops) |
| `video_generation` | `visual_prompt`, duration, character sheet | `video_key` | Fan-out per scene (LangGraph `Send`); provider is async: submit → poll → download |
| `video_validation` | each clip | pass/fail per scene | Duration, resolution, non-black frames; failed → `FAILED`, retryable |
| `ffmpeg_stitcher` | validated clips + audio | `final_video_key` | Normalize fps/resolution, mux narration, optional music, burn-in disclaimer for couple video |
| `final_quality_check` | final MP4 | `qc_report` | Duration 45–60 s, audio present, A/V drift under threshold |

### 8.4 Scene-level retry

`POST /jobs/{id}/scenes/{index}/retry` enqueues `retry_scene(job_id, index)`, which runs only `video_generation → video_validation` for that scene, then re-runs `ffmpeg_stitcher → final_quality_check`. Audio and other scenes are reused from storage.

### 8.5 Provider interfaces (`providers/base.py`)

```python
class LLMProvider(Protocol):
    async def generate_structured(self, prompt: str, schema: type[BaseModel]) -> BaseModel: ...

class TTSProvider(Protocol):
    async def synthesize(self, text: str, language: NarrationLanguage, voice: str) -> bytes: ...  # WAV

class VideoProvider(Protocol):
    async def submit(self, prompt: str, duration_s: float, ref_image_key: str | None) -> str: ...  # remote job id
    async def poll(self, remote_job_id: str) -> Literal["pending", "done", "failed"]: ...
    async def download(self, remote_job_id: str) -> bytes: ...
```

Mock implementations:
- `MockLLM` returns deterministic Tamil sample text and 3 scenes.
- `MockTTS` generates a silent or tone WAV of length proportional to text (via FFmpeg `anullsrc`/`sine`) so ffprobe timing logic is exercised for real.
- `MockVideo` generates a coloured test clip with the scene number (FFmpeg `testsrc`/`color` + `drawtext`).

This means **Phase 1 ends with a real, playable MP4 produced end-to-end at zero API cost.**

### 8.6 Retries, timeouts, idempotency

- Provider calls wrapped with `tenacity`: exponential backoff, retry on 429/5xx/timeouts only, never on 4xx validation errors.
- Every provider call has an explicit timeout (`httpx.Timeout`).
- Video polling: interval 5–10 s, overall deadline per scene (e.g. 15 min) 🧪 — tune once real latency is known.
- Storage keys are deterministic: `jobs/{job_id}/scenes/{index}/attempt_{n}.mp4` — re-running a step never corrupts another attempt.
- Each `cost_events` row is written immediately after the provider responds, even if a later step fails.

---

## 9. Privacy, Consent & Deletion Rules

These are enforced in code (services layer), not just in the UI.

1. **No consent, no processing.** `profile_processing` is required to create a profile; `third_party_ai` is required before any text leaves our servers.
2. **Data minimisation.** Only fields needed for the video are sent to providers. Never send email, phone number, exact address, or user IDs. Use the display name only if the user agreed to it appearing in narration.
3. **Photos.** Accepted only with `photo_storage` consent; EXIF (GPS) stripped on upload; stored encrypted at rest (S3 SSE); never sent to a provider unless the matching likeness consent is active and the feature flag is on.
4. **Couple video.** Requires both people's consent for that specific pairing. Character mode = the *least* realistic mode of the two.
5. **Withdrawal.** Withdrawing a likeness or couple consent → delete affected videos and photos from storage, revoke access, mark jobs `cancelled`. Log the deletion (without personal content).
6. **AI disclosure.** Couple videos carry a burned-in caption (Tamil + English), e.g. "AI-generated imaginary scenario — not a prediction." The API also returns this text in `VideoAccess.disclaimer`.
7. **No invented facts.** Prompts instruct the LLM to use only provided information; `profile_understanding` output includes an `evidence` quote for each trait, and traits without evidence are dropped.
8. **Provider due diligence** 🔍. Before switching any provider from `mock`, record: data retention period, whether data is used for training, data location, and whether a paid/enterprise tier changes these terms. Free tiers of some AI APIs may allow use of inputs for product improvement — check before sending real user data.
9. **Regulatory** 🔍. Review obligations under India's Digital Personal Data Protection Act 2023 and its rules, and any current requirements for labelling synthetically generated media, with a legal adviser before launch.
10. **Adults only.** Age ≥ 18 validated at schema level; consider verification in Phase 7.

---

## 10. Caching & Avoiding Regeneration

`services/fingerprint.py`:

```python
def profile_fingerprint(profile, character_mode, pipeline_version) -> str:
    fields = {
        "intro_text": profile.intro_text,
        "daily_routine": profile.daily_routine,
        "hobbies": sorted(profile.hobbies),
        "personality_traits": sorted(profile.personality_traits),
        "partner_expectations": profile.partner_expectations,
        "language": profile.narration_language,
        "character_mode": character_mode,
        "pipeline_version": pipeline_version,
    }
    return sha256(json.dumps(fields, sort_keys=True, ensure_ascii=False).encode()).hexdigest()

def couple_fingerprint(fp_a: str, fp_b: str, character_mode, pipeline_version) -> str:
    a, b = sorted([fp_a, fp_b])           # order-independent
    return sha256(f"{a}|{b}|{character_mode}|{pipeline_version}".encode()).hexdigest()
```

- Same fingerprint + succeeded job → return the existing video (`reused_existing_video: true`).
- `profile_insights` are cached by fingerprint too, so the couple pipeline reuses each person's analysis instead of re-calling the LLM.
- Changing `city` or `age` does not change the fingerprint (not used in the video). Adjust the field list deliberately.

---

## 11. Local Setup

```bash
# 1. Infrastructure
docker compose up -d            # postgres:16 + redis:7

# 2. Python env
uv venv && source .venv/bin/activate
uv pip install -e ".[dev]"
cp .env.example .env

# 3. Database
alembic upgrade head

# 4. Run API and worker (two terminals)
uvicorn app.main:app --reload --port 8000
arq app.worker.settings.WorkerSettings

# 5. Check
curl http://localhost:8000/api/v1/health
open http://localhost:8000/docs   # interactive Swagger UI
```

`docker-compose.yml` minimum:

```yaml
services:
  postgres:
    image: postgres:16
    environment: { POSTGRES_USER: app, POSTGRES_PASSWORD: app, POSTGRES_DB: matchmaking }
    ports: ["5432:5432"]
  redis:
    image: redis:7
    ports: ["6379:6379"]
```

---

## 12. Testing Strategy

| Level | What | Tool |
|---|---|---|
| Unit | Fingerprints, consent resolution, character-mode minimum, access control | pytest |
| API | Each endpoint's happy path + permission failures (403/404/409) | pytest + `httpx.AsyncClient` |
| Pipeline | Full individual + couple graph with mock providers produces a 45–60 s MP4 | pytest, real FFmpeg |
| Retry | Force `MockVideo` to fail scene 2 → job `partially_failed` → retry scene 2 only → `succeeded`; other scenes' files untouched | pytest |
| Contract | Each real provider adapter against a recorded response | pytest + respx (Phase 2+) |

**Must-have consent tests** (`test_consent_rules.py`):
- Couple video request with only one consent → 409.
- A=photoreal, B=fictional → job created with `fictional`.
- Withdraw couple consent → video access returns 404 for both, file deleted.
- Photo upload without `photo_storage` consent → 403.

---

## 13. Build Order (with checkpoints)

Each step should end with something you can run and see.

| Step | Build | Checkpoint |
|---|---|---|
| 1 | Project skeleton, `config.py`, `/health`, docker-compose | `/health` returns DB + Redis OK |
| 2 | ORM models + Alembic migration | Tables visible in Postgres |
| 3 | Auth stub + profiles CRUD + consents | Create/read/update profile in Swagger UI |
| 4 | Fingerprint + access-control services + unit tests | Tests green |
| 5 | arq worker + `jobs` endpoints with a dummy task | POST job → poll → `succeeded` |
| 6 | Storage interface (`LocalStorage`) + `media/ffmpeg.py` (probe, concat, mux) | ffprobe duration test passes |
| 7 | Mock providers + LangGraph individual graph | **Playable mock intro MP4** |
| 8 | Couples endpoints + couple graph (mock) + disclaimer burn-in | Playable mock couple MP4, consent tests green |
| 9 | Scene retry + Postgres checkpointer | Retry test green; kill worker mid-job → resumes |
| 10 | Cost events table + per-job cost summary in `GET /jobs/{id}` | Mock costs visible |
| → Phase 2 | Swap `MockLLM` → `GeminiProvider` | Real Tamil scripts, still mock audio/video |
| → Phase 3 | Swap `MockTTS` → `SarvamProvider` | Real Tamil narration over mock visuals |
| → Phase 4 | Swap `MockVideo` → real video provider | First real AI video |

---

## 14. Open Items to Verify Before Each Integration 🔍

| Item | Why it matters |
|---|---|
| Gemini Flash: current model name, structured-output support, Tamil quality, pricing, data-retention terms on free vs paid tier | Script quality, cost, privacy |
| Sarvam Bulbul: current version name, Tamil/Tanglish voices, max characters per request, output format, pricing, retention | Audio pipeline design |
| Wan 2.2: hosted API options (and providers), max clip length per call, image-to-video support, per-second pricing vs self-hosted GPU cost | Scene count, budget |
| Character consistency: does reference-image conditioning keep a fictional character recognisable across 3–4 clips? | Core quality risk — prototype this early 🧪 |
| MuseTalk: needed at all? Narration-over-B-roll may avoid visible speech entirely for v1 | Could remove a whole stage |
| LangGraph Postgres checkpointer package and API | Resumability |
| Legal review: DPDP Act 2023, synthetic media labelling, likeness rights | Launch blocker for likeness modes |

---

## 15. Recommended v1 Video Style (to keep cost and risk low)

- **Narration over cinematic B-roll**, no on-screen speaking → no lip-sync needed in v1.
- **3 scenes per video**, each sized to its measured audio duration (about 15–20 s each). 🧪 If the video model's max clip length is shorter, generate 2 shots per scene and concatenate.
- **720p first**, upscale or move to 1080p only after quality is approved.
- **Fictional characters from a fixed "character sheet"** (age range, clothing palette, setting) generated once per profile and reused across all scenes, including the couple video.