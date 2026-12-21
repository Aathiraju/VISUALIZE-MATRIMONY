import base64

import httpx

from app.enums import NarrationLanguage
from app.providers.retry import post_with_retry

SARVAM_URL = "https://api.sarvam.ai/text-to-speech"
MAX_CHARS = 2500


class SarvamTTS:
    name = "sarvam"

    def __init__(self, api_key: str, model: str, pace: float, temperature: float):
        self.api_key = api_key
        self.model = model
        self.pace = pace
        self.temperature = temperature

    async def synthesize(self, text: str, language: NarrationLanguage, voice: str) -> bytes:
        if len(text) > MAX_CHARS:
            raise ValueError(f"Narration is {len(text)} chars; Sarvam allows {MAX_CHARS}.")
        payload = {
            "text": text,
            "language_code": "ta-IN",  # Tamil and Tanglish both use the Tamil voice
            "model": self.model,
            "speaker": voice,
            "pace": self.pace,
            "temperature": self.temperature,
            "speech_sample_rate": 22050,
            "output_audio_codec": "wav",
            "enable_preprocessing": language == NarrationLanguage.TANGLISH,
        }
        async with httpx.AsyncClient(timeout=httpx.Timeout(60.0, connect=10.0)) as client:
            resp = await post_with_retry(
                client, "sarvam", SARVAM_URL, json=payload, headers={"api-subscription-key": self.api_key}
            )
        audios = resp.json().get("audios") or []
        if not audios:
            raise RuntimeError("Sarvam returned no audio")
        return base64.b64decode(audios[0])
