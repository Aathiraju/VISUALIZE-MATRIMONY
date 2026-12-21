"""Node: profile_understanding - turn the raw profile into a clean fact sheet.

The fact sheet is the ONLY material story_generation may use. Pure transformation,
no I/O: trims text, drops empty fields, de-duplicates list items.
"""
from langgraph.runtime import Runtime

from app.pipeline.context import PipelineContext
from app.pipeline.observability import traced
from app.pipeline.state import IntroState


def _clean(value):
    if isinstance(value, str):
        value = " ".join(value.split())
        return value or None
    if isinstance(value, list):
        seen, out = set(), []
        for v in value:
            v = " ".join(str(v).split())
            if v and v.lower() not in seen:
                seen.add(v.lower())
                out.append(v)
        return out
    return value


@traced("profile_understanding")
async def profile_understanding(state: IntroState, runtime: Runtime[PipelineContext]) -> dict:
    facts = {k: _clean(v) for k, v in state["profile_input"].items()}
    facts["hobbies"] = facts.get("hobbies") or []
    facts["personality"] = facts.get("personality") or []
    return {"facts": facts}
