"""Node: timeline_check - is the spoken video 45-60 s?

Too short or too long -> ask story_generation for a rewrite with a word target computed
from how fast the voice actually spoke (max MAX_STORY_REWRITES times, then accept).
Any failed scene -> fail.
"""
from langgraph.runtime import Runtime

from app.pipeline.context import PipelineContext
from app.pipeline.observability import traced
from app.pipeline.state import IntroState


def current_audio(state: IntroState) -> list[dict]:
    return sorted((a for a in state.get("audio", []) if a["version"] == state["version"]), key=lambda a: a["index"])


@traced("timeline_check")
async def timeline_check(state: IntroState, runtime: Runtime[PipelineContext]) -> dict:
    s = runtime.context.settings
    audio = current_audio(state)
    failed = [a for a in audio if a["error"]]
    if failed or len(audio) != len(state["scenes"]):
        detail = "; ".join(f"scene {a['index']}: {a['error']}" for a in failed) or "missing scene audio"
        return {"timeline_verdict": "fail", "error": f"Voice generation failed ({detail})"}

    total = round(sum(a["duration_s"] for a in audio), 2)
    in_range = s.target_min_seconds <= total <= s.target_max_seconds
    rewrites_done = state["version"] - 1
    if in_range or rewrites_done >= s.max_story_rewrites:
        return {"total_duration_s": total, "timeline_verdict": "accept"}

    # Words per second as actually spoken -> words per scene that would hit the middle of the range.
    words = sum(len(sc["narration"].split()) for sc in state["scenes"])
    target_s = (s.target_min_seconds + s.target_max_seconds) / 2
    per_scene = max(15, round(words / total * target_s / len(state["scenes"])))
    direction = "longer" if total < s.target_min_seconds else "shorter"
    feedback = (f"The previous version was {total:.0f} seconds when spoken; it must be "
                f"{s.target_min_seconds}-{s.target_max_seconds} seconds. Make it {direction}: "
                f"write about {per_scene} words per scene. Keep the same facts.")
    return {"total_duration_s": total, "timeline_verdict": "rewrite", "feedback": feedback}


def route_after_timeline(state: IntroState) -> str:
    return state["timeline_verdict"]
