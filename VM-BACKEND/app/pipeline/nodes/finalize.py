"""Nodes: finalize / fail - write the job's final status."""
from langgraph.runtime import Runtime

from app.enums import JobStatus
from app.pipeline import repository as repo
from app.pipeline.context import PipelineContext
from app.pipeline.observability import traced
from app.pipeline.state import IntroState


@traced("finalize")
async def finalize(state: IntroState, runtime: Runtime[PipelineContext]) -> dict:
    await repo.set_job_status(state["job_id"], JobStatus.SUCCEEDED, finished=True)
    return {}


@traced("fail")
async def fail(state: IntroState, runtime: Runtime[PipelineContext]) -> dict:
    await repo.set_job_status(state["job_id"], JobStatus.FAILED, error=state.get("error") or "Unknown error", finished=True)
    return {}
