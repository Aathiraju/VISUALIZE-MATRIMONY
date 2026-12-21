"""Node: load_profile - read the job's profile from the DB, keeping only AI-safe fields.

Data minimisation happens here, at the source: religion, caste, sub-caste, gothram and
income are never loaded into the graph state, so they can't reach a prompt or a checkpoint.
"""
from langgraph.runtime import Runtime

from app.enums import JobStatus
from app.pipeline import repository as repo
from app.pipeline.context import PipelineContext
from app.pipeline.observability import traced
from app.pipeline.state import IntroState

AI_SAFE_DETAILS = ["occupation", "education", "city", "state", "home_city", "eating_habits", "mother_tongue"]


@traced("load_profile")
async def load_profile(state: IntroState, runtime: Runtime[PipelineContext]) -> dict:
    job, p = await repo.load_job_and_profile(state["job_id"])
    await repo.set_job_status(state["job_id"], JobStatus.SCRIPTING)
    details = p.details or {}
    return {
        "profile_id": str(p.id),
        "language": p.narration_language.value,
        "voice": job.voice,
        "profile_input": {
            "name": p.name,
            "gender": p.gender.value,
            "age": p.age,
            "profile_for": details.get("profile_for"),
            **{k: details.get(k) for k in AI_SAFE_DETAILS},
            "about_me": p.about_me,
            "daily_routine": p.daily_routine,
            "hobbies": list(p.hobbies or []),
            "personality": list(p.personality or []),
            "partner_expectations": p.partner_expectations,
            "narration_language": p.narration_language.value,
        },
    }
