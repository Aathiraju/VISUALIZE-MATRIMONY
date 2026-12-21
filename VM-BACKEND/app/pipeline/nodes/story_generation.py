"""Node: story_generation - the LLM writes the 3-scene Tamil/Tanglish script.

Runs again when timeline_check asks for a rewrite; its feedback (target words per scene)
is passed to the prompt. Malformed model output is retried by the node's RetryPolicy.
"""
from langgraph.runtime import Runtime

from app.enums import SCENE_MOODS, SCENE_SETTINGS
from app.pipeline.context import PipelineContext
from app.pipeline.observability import traced
from app.pipeline.state import IntroState


class ScriptFormatError(Exception):
    """The model returned something we can't use. Retryable."""


@traced("story_generation")
async def story_generation(state: IntroState, runtime: Runtime[PipelineContext]) -> dict:
    ctx = runtime.context
    n = ctx.settings.scene_count
    try:
        script = await ctx.llm.generate_intro_script(state["facts"], n, feedback=state.get("feedback"))
    except ValueError as e:  # JSON / schema problems
        raise ScriptFormatError(str(e)) from e
    if len(script.scenes) < 2:
        raise ScriptFormatError(f"Script has only {len(script.scenes)} scene(s)")

    scenes = [
        {
            "index": i,
            "narration": sc.narration.strip(),
            "caption": sc.caption.strip()[:120],
            "visual_prompt": sc.visual_prompt.strip(),
            "setting": sc.setting if sc.setting in SCENE_SETTINGS else "home",
            "mood": sc.mood if sc.mood in SCENE_MOODS else "warm",
        }
        for i, sc in enumerate(script.scenes[:n])
    ]
    if any(not s["narration"] for s in scenes):
        raise ScriptFormatError("Empty narration in a scene")
    return {"title": script.title.strip()[:200], "scenes": scenes,
            "version": state.get("version", 0) + 1, "feedback": None}
