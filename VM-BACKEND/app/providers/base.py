from typing import Protocol

from pydantic import BaseModel

from app.enums import NarrationLanguage


class ScriptScene(BaseModel):
    narration: str
    caption: str
    visual_prompt: str
    setting: str
    mood: str


class Script(BaseModel):
    title: str
    scenes: list[ScriptScene]


class LLMProvider(Protocol):
    name: str

    async def generate_intro_script(self, profile: dict, scene_count: int, feedback: str | None = None) -> Script: ...


class TTSProvider(Protocol):
    name: str

    async def synthesize(self, text: str, language: NarrationLanguage, voice: str) -> bytes:
        """Return WAV bytes."""
        ...
