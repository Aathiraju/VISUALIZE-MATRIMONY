from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", populate_by_name=True)

    database_url: str = "postgresql+asyncpg://app:app@localhost:55433/matchmaking"
    media_dir: Path = Path("./data")

    # Script generation. LLM_PROVIDER = openrouter | groq | mock, or empty to pick
    # automatically: OpenRouter if its key is set, else Groq, else the free mock.
    llm_provider_override: str = Field(default="", alias="LLM_PROVIDER")

    openrouter_api_key: str = ""
    openrouter_model: str = ""
    openrouter_zdr: bool = True       # only zero-data-retention endpoints

    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"

    # Sarvam: Tamil TTS. Empty key -> mock provider.
    sarvam_api_key: str = ""
    sarvam_model: str = "bulbul:v3"
    sarvam_speaker_male: str = "rohan"
    sarvam_speaker_female: str = "ishita"
    sarvam_pace: float = 1.0
    sarvam_temperature: float = 0.6

    scene_count: int = 3
    target_min_seconds: int = 45
    target_max_seconds: int = 60
    max_story_rewrites: int = 2       # timeline_check loops back at most this many times

    # The Next.js onboarding app calls this API from the browser.
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    @property
    def llm_provider(self) -> str:
        if self.llm_provider_override:
            return self.llm_provider_override.lower()
        if self.openrouter_api_key:
            return "openrouter"
        if self.groq_api_key:
            return "groq"
        return "mock"

    @property
    def tts_provider(self) -> str:
        return "sarvam" if self.sarvam_api_key else "mock"


@lru_cache
def get_settings() -> Settings:
    return Settings()
