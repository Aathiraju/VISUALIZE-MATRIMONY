"""Node: save_script - persist the script so the UI can show it while voices are made."""
from langgraph.runtime import Runtime
from langgraph.types import Send

from app.enums import JobStatus
from app.pipeline import repository as repo
from app.pipeline.context import PipelineContext
from app.pipeline.observability import traced
from app.pipeline.state import IntroState, VoiceTask


@traced("save_script")
async def save_script(state: IntroState, runtime: Runtime[PipelineContext]) -> dict:
    await repo.replace_scenes(state["job_id"], state["scenes"])
    await repo.set_job_status(state["job_id"], JobStatus.VOICING, title=state["title"])
    return {}


def fan_out_voices(state: IntroState) -> list[Send]:
    """Edge: one parallel voice_scene branch per scene."""
    return [
        Send("voice_scene", VoiceTask(job_id=state["job_id"], version=state["version"],
                                      language=state["language"], voice=state["voice"], scene=scene))
        for scene in state["scenes"]
    ]
