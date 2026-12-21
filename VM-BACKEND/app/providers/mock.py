"""Free, offline stand-ins so the whole flow runs without API keys."""
import io
import math
import struct
import wave

from app.enums import NarrationLanguage
from app.providers.base import Script, ScriptScene


class MockLLM:
    name = "mock"

    async def generate_intro_script(self, profile: dict, scene_count: int, feedback: str | None = None) -> Script:
        name = profile["name"]
        hobbies = ", ".join(profile["hobbies"][:3]) or "புதுசா கத்துக்கறது"
        city = profile.get("city") or "என் ஊர்"
        scenes = [
            ScriptScene(
                narration=f"வணக்கம்! நான் {name}. நான் {city}-ல இருக்கேன். என் ஒவ்வொரு நாளும் ஒரு சின்ன routine-ஓட ஆரம்பிக்கும். அமைதியா, சந்தோஷமா வாழறது தான் எனக்குப் பிடிக்கும்.",
                caption=f"Meet {name}",
                visual_prompt="A fictional young person starting a calm morning at home, soft sunrise light, cinematic.",
                setting="morning", mood="calm",
            ),
            ScriptScene(
                narration=f"ஓய்வு நேரத்துல எனக்கு {hobbies} ரொம்பப் பிடிக்கும். இதெல்லாம் எனக்கு நிறைய சந்தோஷம் தரும். புது விஷயங்களைத் தெரிஞ்சுக்கறதும் எனக்குப் பிடிக்கும்.",
                caption="What I love doing",
                visual_prompt="A fictional person happily enjoying their hobby, warm afternoon light, cinematic.",
                setting="music", mood="joyful",
            ),
            ScriptScene(
                narration="என் வாழ்க்கைத் துணை அன்பா, புரிஞ்சுக்கற மனசோட இருக்கணும்னு நினைக்கிறேன். ரெண்டு பேரும் சேர்ந்து சிரிச்சு, சேர்ந்து வளரணும். அது தான் என் ஆசை.",
                caption="Looking for my partner",
                visual_prompt="A fictional person looking hopefully at a sunset from a balcony, warm tones, cinematic.",
                setting="evening", mood="warm",
            ),
        ]
        return Script(title=f"{name}'s introduction (mock)", scenes=scenes[:scene_count])


class MockTTS:
    """Generates a soft, quiet tone WAV whose length is proportional to the text."""

    name = "mock"
    sample_rate = 22050

    async def synthesize(self, text: str, language: NarrationLanguage, voice: str) -> bytes:
        seconds = max(4.0, min(25.0, len(text) * 0.09))
        n = int(seconds * self.sample_rate)
        frames = bytearray()
        for i in range(n):
            t = i / self.sample_rate
            fade = min(1.0, t / 0.5, (seconds - t) / 0.5)
            sample = 0.04 * fade * math.sin(2 * math.pi * 220 * t)
            frames += struct.pack("<h", int(sample * 32767))
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(self.sample_rate)
            w.writeframes(bytes(frames))
        return buf.getvalue()
