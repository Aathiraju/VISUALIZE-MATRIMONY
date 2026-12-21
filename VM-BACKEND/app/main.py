import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api import health, jobs, pipeline, profiles
from app.config import get_settings
from app.db import init_db
from app.pipeline.runner import resume_unfinished_jobs, setup_checkpointer

logging.basicConfig(level=logging.INFO)

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await setup_checkpointer()
    await resume_unfinished_jobs()
    yield


settings = get_settings()
settings.media_dir.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="AI Matchmaking Video API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(health.router)
app.include_router(profiles.router)
app.include_router(jobs.router)
app.include_router(pipeline.router)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.mount("/media", StaticFiles(directory=settings.media_dir), name="media")


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/watch/{job_id}", include_in_schema=False)
def watch(job_id: str):
    # Phase 1: the "video" is an animated HTML player. Phase 2 swaps this for a real MP4.
    return FileResponse(STATIC_DIR / "watch.html", headers={"Cache-Control": "no-store"})
