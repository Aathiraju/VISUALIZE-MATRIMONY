import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session
from app.enums import JobStatus, JobType
from app.models import Job, Profile
from app.schemas import JobCreateResponse, ProfileCreate, ProfileRead, ProfileWithJob
from app.pipeline.runner import run_intro_job
from app.services.voice import pick_voice

router = APIRouter(prefix="/api", tags=["profiles"])

STORY_FIELDS = {
    "about_me", "daily_routine", "hobbies", "personality", "partner_expectations", "narration_language",
}
CORE_FIELDS = {"name", "gender", "dob_date", "dob_month", "dob_year"}


def _apply(profile: Profile, body: ProfileCreate) -> None:
    data = body.model_dump()
    profile.name = body.name
    profile.gender = body.gender
    profile.dob = body.dob
    for k in STORY_FIELDS:
        setattr(profile, k, data[k])
    profile.details = {
        k: v for k, v in data.items() if k not in STORY_FIELDS | CORE_FIELDS and v is not None
    }


async def _get_profile(db: AsyncSession, profile_id: uuid.UUID) -> Profile:
    profile = await db.get(Profile, profile_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


async def _start_intro_job(db: AsyncSession, profile: Profile, background: BackgroundTasks) -> JobCreateResponse:
    s = get_settings()
    job = Job(
        type=JobType.INDIVIDUAL_INTRO, status=JobStatus.QUEUED, profile_id=profile.id,
        llm_provider=s.llm_provider, tts_provider=s.tts_provider, voice=pick_voice(profile.gender),
    )
    db.add(job)
    await db.commit()
    # Prototype: runs in-process after the response. Move to a real worker queue later.
    background.add_task(run_intro_job, job.id)
    return JobCreateResponse(job_id=job.id, status=job.status, watch_url=f"/watch/{job.id}")


@router.post("/onboarding", response_model=ProfileWithJob, status_code=status.HTTP_201_CREATED)
async def submit_onboarding(
    body: ProfileCreate, background: BackgroundTasks, db: AsyncSession = Depends(get_session)
):
    """One call from the Next.js /about screen: save the profile and start the intro video."""
    profile = Profile()
    _apply(profile, body)
    db.add(profile)
    await db.commit()
    await db.refresh(profile)
    job = await _start_intro_job(db, profile, background)
    return ProfileWithJob(profile=ProfileRead.model_validate(profile), job=job)


@router.post("/profiles", response_model=ProfileRead, status_code=status.HTTP_201_CREATED)
async def create_profile(body: ProfileCreate, db: AsyncSession = Depends(get_session)):
    profile = Profile()
    _apply(profile, body)
    db.add(profile)
    await db.commit()
    await db.refresh(profile)
    return profile


@router.get("/profiles", response_model=list[ProfileRead])
async def list_profiles(db: AsyncSession = Depends(get_session)):
    rows = await db.scalars(select(Profile).order_by(Profile.created_at.desc()).limit(100))
    return rows.all()


@router.get("/profiles/{profile_id}", response_model=ProfileRead)
async def get_profile(profile_id: uuid.UUID, db: AsyncSession = Depends(get_session)):
    return await _get_profile(db, profile_id)


@router.put("/profiles/{profile_id}", response_model=ProfileRead)
async def update_profile(profile_id: uuid.UUID, body: ProfileCreate, db: AsyncSession = Depends(get_session)):
    profile = await _get_profile(db, profile_id)
    _apply(profile, body)
    await db.commit()
    await db.refresh(profile)
    return profile


@router.delete("/profiles/{profile_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_profile(profile_id: uuid.UUID, db: AsyncSession = Depends(get_session)):
    profile = await _get_profile(db, profile_id)
    await db.delete(profile)
    await db.commit()


@router.post(
    "/profiles/{profile_id}/videos/intro", response_model=JobCreateResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def start_intro_video(
    profile_id: uuid.UUID, background: BackgroundTasks, db: AsyncSession = Depends(get_session)
):
    profile = await _get_profile(db, profile_id)
    return await _start_intro_job(db, profile, background)
