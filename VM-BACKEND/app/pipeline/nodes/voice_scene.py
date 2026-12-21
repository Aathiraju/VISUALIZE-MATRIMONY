"""Node: voice_scene - Tamil voice for ONE scene (runs in parallel, one branch per scene).

Measures the real audio length (never estimated). A failure is recorded on the scene
instead of crashing the whole graph, so timeline_check can decide what to do.
"""
from langgraph.runtime import Runtime

from app.enums import NarrationLanguage
from app.pipeline import repository as repo
from app.pipeline.context import PipelineContext
from app.pipeline.observability import traced
from app.pipeline.state import VoiceTask
from app.services.audio import wav_duration_seconds


@traced("voice_scene")
async def voice_scene(task: VoiceTask, runtime: Runtime[PipelineContext]) -> dict:
    ctx = runtime.context
    scene = task["scene"]
    # Deterministic key per script version: a rewrite never overwrites earlier audio.
    key = f"jobs/{task['job_id']}/v{task['version']}/scene_{scene['index']}.wav"
    try:
        wav = await ctx.tts.synthesize(scene["narration"], NarrationLanguage(task["language"]), task["voice"])
        ctx.storage.save(key, wav)
        duration, error = wav_duration_seconds(wav), None
    except Exception as e:
        key, duration, error = None, None, str(e)
    await repo.save_scene_audio(task["job_id"], scene["index"], audio_key=key, duration_s=duration, error=error)
    return {"audio": [{"index": scene["index"], "version": task["version"],
                       "audio_key": key, "duration_s": duration, "error": error}]}
