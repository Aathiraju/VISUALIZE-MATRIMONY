"""Graph state. Kept small and JSON-serialisable because the checkpointer stores it."""
from operator import add
from typing import Annotated, TypedDict


class SceneDraft(TypedDict):
    index: int
    narration: str          # Tamil / Tanglish, spoken
    caption: str            # short English on-screen title
    visual_prompt: str      # English, for the Phase 2 video model
    setting: str            # drives the HTML animation
    mood: str


class SceneAudio(TypedDict):
    index: int
    version: int            # which script version this audio belongs to
    audio_key: str | None
    duration_s: float | None
    error: str | None


class VoiceTask(TypedDict):
    """Payload sent to each parallel voice_scene branch."""
    job_id: str
    version: int
    language: str
    voice: str
    scene: SceneDraft


class IntroState(TypedDict, total=False):
    # input
    job_id: str
    # load_profile
    profile_id: str
    language: str
    voice: str
    profile_input: dict     # AI-safe fields only (no religion/caste/gothram/income)
    # profile_understanding
    facts: dict             # cleaned fact sheet the story may use - nothing else
    # story_generation
    title: str
    scenes: list[SceneDraft]
    version: int            # bumps on every (re)write
    feedback: str | None    # set by timeline_check when a rewrite is needed
    # voice_scene (fan-in: every branch appends)
    audio: Annotated[list[SceneAudio], add]
    # timeline_check
    total_duration_s: float
    timeline_verdict: str   # "accept" | "rewrite" | "fail"
    error: str | None
    # join_audio
    full_audio_key: str
