# AI Matchmaking Video API (FastAPI)

> New here (especially from Node.js)? Start with [`docs/PROJECT_GUIDE.md`](docs/PROJECT_GUIDE.md): every file explained step by step.

Profile → Groq writes a Tamil/Tanglish script (3 scenes) → Sarvam voices each scene → HTML player (Phase 1) → real video (Phase 2).

Runs entirely in Docker (the laptop's Application Control blocks compiled Python packages on Windows; containers are unaffected).

## Run
```powershell
# 1. One-time: put your keys in .env (leave empty to use free mock providers)
#    GROQ_API_KEY=...
#    SARVAM_API_KEY=...

# 2. Start API + Postgres
docker compose up -d --build

# 3. Logs
docker logs -f matchmaking-api
```

- Swagger docs: http://localhost:8000/docs
- Health (shows which providers are active): http://localhost:8000/api/health

Code changes in `app/` reload automatically. After editing `.env` or `requirements.txt`:
```powershell
docker compose up -d --build
```

Stop: `docker compose down` (data is kept). Wipe the database too: `docker compose down -v`.

## Main endpoint (called by the Next.js /about screen)

`POST /api/onboarding` with the Next.js readable data (`jodii:p1:readable` + `jodii:p2:readable`) plus:

| Field | Type | Rule |
|---|---|---|
| `about_me` | string | 20–2000 chars |
| `daily_routine` | string | 10–2000 chars |
| `hobbies` | string (comma separated) or list | at least 1 |
| `personality` | string (comma separated) or list | optional |
| `partner_expectations` | string | 10–2000 chars |
| `narration_language` | `"ta"` or `"ta-en"` (Tanglish) | default `"ta-en"` |

Returns `profile` and `job` (`job_id`, `watch_url`). Poll `GET /api/jobs/{job_id}` every 3 s until `status` is `succeeded` or `failed`.

## Pipeline (LangGraph)

Each job is one LangGraph thread (`thread_id = job_id`) with a Postgres checkpointer:
a job interrupted by a restart resumes from its last finished node at startup.

```
START → load_profile → profile_understanding → story_generation → save_script
                                                  ▲                    │ fan-out (one per scene, parallel)
                                                  │                    ▼
                                         rewrite  │              voice_scene ×3
                               (outside 45–60 s,  │                    │ fan-in
                                    max 2 times)  └──────────── timeline_check ──fail──▶ fail → END
                                                                       │ accept
                                                                       ▼
                                                        join_audio → finalize → END
```

| Node | File | Does |
|---|---|---|
| load_profile | `nodes/load_profile.py` | Loads the profile, **AI-safe fields only** |
| profile_understanding | `nodes/profile_understanding.py` | Cleans it into the fact sheet the story may use |
| story_generation | `nodes/story_generation.py` | LLM writes the 3-scene script (retries malformed output once) |
| save_script | `nodes/save_script.py` | Saves scenes, then fans out one voice task per scene |
| voice_scene | `nodes/voice_scene.py` | Sarvam voice for one scene, measures real length |
| timeline_check | `nodes/timeline_check.py` | 45–60 s? accept / rewrite with a word target / fail |
| join_audio | `nodes/join_audio.py` | Joins scene audio into one `full.wav` for the player |
| finalize / fail | `nodes/finalize.py` | Final job status |

Wiring: `app/pipeline/graph_intro.py` · run/resume: `app/pipeline/runner.py` ·
DB access: `app/pipeline/repository.py` · dependencies (LLM/TTS/storage): `app/pipeline/context.py`.
Live diagram: `GET /api/pipeline/graph` (paste the Mermaid text into mermaid.live).
Full technical reference (state, node contracts, invariants, resume, how to extend): [`docs/LANGGRAPH.md`](docs/LANGGRAPH.md).
Plain-language, one file per part: [`docs/langgraph/`](docs/langgraph/00-index.md).

## Privacy
Religion, caste, sub-caste, gothram and income are stored but never sent to any AI service or spoken
(`AI_SAFE_DETAILS` in `app/pipeline/nodes/load_profile.py`, applied before anything enters the graph).

## Structure
```
app/
  main.py, config.py, db.py, models.py, schemas.py, enums.py
  api/          health, profiles (+ /onboarding), jobs, pipeline (graph diagram)
  pipeline/     LangGraph: state, context, graph_intro, runner, repository, nodes/
  providers/    chat_llm (OpenRouter/Groq), sarvam_tts, mock, prompts, retry
  services/     storage, audio, voice
static/         watch.html = Phase 1 animated HTML player (/watch/{job_id})
data/           generated audio (served at /media)
```
