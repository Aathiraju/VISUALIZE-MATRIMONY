"""The intro-video graph: wiring only. Each node lives in app/pipeline/nodes/."""
from langgraph.graph import END, START, StateGraph
from langgraph.types import RetryPolicy

from app.pipeline.context import PipelineContext
from app.pipeline.nodes.finalize import fail, finalize
from app.pipeline.nodes.join_audio import join_audio
from app.pipeline.nodes.load_profile import load_profile
from app.pipeline.nodes.profile_understanding import profile_understanding
from app.pipeline.nodes.save_script import fan_out_voices, save_script
from app.pipeline.nodes.story_generation import ScriptFormatError, story_generation
from app.pipeline.nodes.timeline_check import route_after_timeline, timeline_check
from app.pipeline.nodes.voice_scene import voice_scene
from app.pipeline.state import IntroState, VoiceTask

# Bad JSON from the model is worth one more try. Network/429/5xx retries happen
# inside the provider clients, so they are not repeated here.
SCRIPT_RETRY = RetryPolicy(max_attempts=2, initial_interval=1.0, retry_on=ScriptFormatError)


def build_intro_graph() -> StateGraph:
    g = StateGraph(IntroState, context_schema=PipelineContext)

    g.add_node("load_profile", load_profile)
    g.add_node("profile_understanding", profile_understanding)
    g.add_node("story_generation", story_generation, retry_policy=SCRIPT_RETRY, timeout=240)
    g.add_node("save_script", save_script)
    g.add_node("voice_scene", voice_scene, input_schema=VoiceTask, timeout=120)
    g.add_node("timeline_check", timeline_check)
    g.add_node("join_audio", join_audio)
    g.add_node("finalize", finalize)
    g.add_node("fail", fail)

    g.add_edge(START, "load_profile")
    g.add_edge("load_profile", "profile_understanding")
    g.add_edge("profile_understanding", "story_generation")
    g.add_edge("story_generation", "save_script")
    g.add_conditional_edges("save_script", fan_out_voices, ["voice_scene"])   # fan-out
    g.add_edge("voice_scene", "timeline_check")                                 # fan-in
    g.add_conditional_edges("timeline_check", route_after_timeline,
                            {"accept": "join_audio", "rewrite": "story_generation", "fail": "fail"})
    g.add_edge("join_audio", "finalize")
    g.add_edge("finalize", END)
    g.add_edge("fail", END)
    return g
