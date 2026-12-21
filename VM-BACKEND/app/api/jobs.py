import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.enums import JobStatus, SceneStatus
from app.models import Job, Profile
from app.schemas import JobRead, SceneRead
from app.services.audio import build_full_audio, full_audio_key
from app.services.storage import get_storage

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


def _progress(job: Job) -> int:
    if job.status in (JobStatus.SUCCEEDED, JobStatus.FAILED):
        return 100
    if job.status == JobStatus.QUEUED:
        return 0
    if job.status == JobStatus.SCRIPTING or not job.scenes:
        return 15
    done = sum(1 for s in job.scenes if s.status != SceneStatus.PENDING)
    return 30 + int(70 * done / len(job.scenes))


@router.get("/{job_id}", response_model=JobRead)
async def get_job(job_id: uuid.UUID, db: AsyncSession = Depends(get_session)):
    job = await db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    profile = await db.get(Profile, job.profile_id)
    storage = get_storage()
    durations = [s.audio_duration_s for s in job.scenes]
    ready = job.status == JobStatus.SUCCEEDED and durations and all(durations)
    full_key = full_audio_key(job.id)
    if ready and not storage.exists(full_key):
        build_full_audio(storage, job)  # jobs made before full.wav existed
    starts, t = [], 0.0
    for d in durations:
        starts.append(round(t, 3) if ready else None)
        t += d or 0
    return JobRead(
        job_id=job.id, type=job.type, status=job.status, progress_pct=_progress(job),
        title=job.title, display_name=profile.name,
        llm_provider=job.llm_provider, tts_provider=job.tts_provider, voice=job.voice,
        total_duration_s=round(sum(durations), 2) if durations and all(durations) else None,
        full_audio_url=storage.url(full_key) if ready else None,
        scenes=[
            SceneRead(
                index=s.index, status=s.status, caption=s.caption, narration_text=s.narration_text,
                visual_prompt=s.visual_prompt, setting=s.setting, mood=s.mood,
                audio_url=storage.url(s.audio_key) if s.audio_key else None,
                audio_duration_s=s.audio_duration_s, start_s=starts[k], error=s.error,
            )
            for k, s in enumerate(job.scenes)
        ],
        error=job.error,
    )
