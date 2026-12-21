"""Run, resume and visualise jobs.

Every job is one LangGraph thread (thread_id = job_id) with a Postgres checkpointer,
so a job interrupted by a restart continues from its last finished node.
"""
import asyncio
import logging
import uuid

from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

from app.config import get_settings
from app.enums import JobStatus
from app.pipeline import repository as repo
from app.pipeline.context import build_context
from app.pipeline.graph_intro import build_intro_graph

log = logging.getLogger("pipeline")


def _pg_url() -> str:
    # The checkpointer uses psycopg; the app uses asyncpg. Same database.
    return get_settings().database_url.replace("postgresql+asyncpg://", "postgresql://")


async def setup_checkpointer() -> None:
    """Create LangGraph's checkpoint tables once (idempotent)."""
    async with AsyncPostgresSaver.from_conn_string(_pg_url()) as saver:
        await saver.setup()


async def run_intro_job(job_id: uuid.UUID | str) -> None:
    job_id = str(job_id)
    config = {"configurable": {"thread_id": job_id}}
    try:
        async with AsyncPostgresSaver.from_conn_string(_pg_url()) as saver:
            graph = build_intro_graph().compile(checkpointer=saver)
            snapshot = await graph.aget_state(config)
            if snapshot.values and not snapshot.next:
                log.info("job=%s already finished, nothing to do", job_id)
                return
            # A checkpoint with pending nodes -> resume (input None); otherwise start fresh.
            graph_input = None if snapshot.next else {"job_id": job_id}
            log.info("job=%s %s", job_id, "resuming" if graph_input is None else "starting")
            await graph.ainvoke(graph_input, config, context=build_context())
    except Exception as e:
        log.exception("job=%s failed", job_id)
        await repo.set_job_status(job_id, JobStatus.FAILED, error=str(e), finished=True)


async def resume_unfinished_jobs() -> None:
    """Called at startup: continue jobs that were running when the server stopped."""
    for job_id in await repo.unfinished_job_ids():
        asyncio.create_task(run_intro_job(job_id))


def intro_graph_mermaid() -> str:
    return build_intro_graph().compile().get_graph().draw_mermaid()
