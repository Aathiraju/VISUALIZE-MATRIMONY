"""Node: join_audio - all scene voices -> one continuous narration file.

The HTML player plays this single file (no audio switching between scenes).
Phase 2 replaces/extends this with an FFmpeg stitcher that also muxes video.
"""
from langgraph.runtime import Runtime

from app.pipeline.context import PipelineContext
from app.pipeline.nodes.timeline_check import current_audio
from app.pipeline.observability import traced
from app.pipeline.state import IntroState
from app.services.audio import concat_wavs, full_audio_key


@traced("join_audio")
async def join_audio(state: IntroState, runtime: Runtime[PipelineContext]) -> dict:
    storage = runtime.context.storage
    parts = [storage.read(a["audio_key"]) for a in current_audio(state)]
    key = storage.save(full_audio_key(state["job_id"]), concat_wavs(parts))
    return {"full_audio_key": key}
