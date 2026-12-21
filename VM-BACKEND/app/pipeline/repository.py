"""All database access for the pipeline. Nodes call these; nothing else in the graph touches the DB."""
import uuid
from datetime import datetime, timezone

from sqlalchemy import delete, select

from app.db import SessionLocal
from app.enums import JobStatus, SceneStatus
from app.models import Job, Profile, Scene


async def load_job_and_profile(job_id: str) -> tuple[Job, Profile]:
    async with SessionLocal() as db:
        job = await db.get(Job, uuid.UUID(job_id))
        if job is None:
            raise LookupError(f"Job {job_id} not found")
        profile = await db.get(Profile, job.profile_id)
        return job, profile


async def set_job_status(job_id: str, status: JobStatus, *, error: str | None = None,
                         title: str | None = None, finished: bool = False) -> None:
    async with SessionLocal() as db:
        job = await db.get(Job, uuid.UUID(job_id))
        job.status = status
        if error is not None:
            job.error = error[:2000]
        if title is not None:
            job.title = title[:200]
        if finished:
            job.finished_at = datetime.now(timezone.utc)
        await db.commit()


async def replace_scenes(job_id: str, scenes: list[dict]) -> None:
    """A rewrite replaces the previous script's scene rows."""
    jid = uuid.UUID(job_id)
    async with SessionLocal() as db:
        await db.execute(delete(Scene).where(Scene.job_id == jid))
        for s in scenes:
            db.add(Scene(
                job_id=jid, index=s["index"], narration_text=s["narration"], caption=s["caption"],
                visual_prompt=s["visual_prompt"], setting=s["setting"], mood=s["mood"],
            ))
        await db.commit()


async def save_scene_audio(job_id: str, index: int, *, audio_key: str | None,
                           duration_s: float | None, error: str | None) -> None:
    async with SessionLocal() as db:
        scene = await db.scalar(select(Scene).where(Scene.job_id == uuid.UUID(job_id), Scene.index == index))
        if scene is None:
            return
        scene.audio_key = audio_key
        scene.audio_duration_s = duration_s
        scene.status = SceneStatus.FAILED if error else SceneStatus.AUDIO_READY
        scene.error = error[:1000] if error else None
        await db.commit()


async def unfinished_job_ids() -> list[str]:
    """Jobs that were running when the process stopped - resumed at startup."""
    async with SessionLocal() as db:
        rows = await db.scalars(select(Job.id).where(
            Job.status.in_([JobStatus.QUEUED, JobStatus.SCRIPTING, JobStatus.VOICING])))
        return [str(r) for r in rows.all()]
