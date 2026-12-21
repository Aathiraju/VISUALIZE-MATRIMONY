from app.config import get_settings
from app.providers.base import LLMProvider, TTSProvider


def get_llm() -> LLMProvider:
    s = get_settings()
    provider = s.llm_provider
    if provider == "openrouter":
        from app.providers.chat_llm import ChatJSONLLM
        return ChatJSONLLM(
            name="openrouter", url="https://openrouter.ai/api/v1/chat/completions",
            api_key=s.openrouter_api_key, model=s.openrouter_model,
            # Only providers that honour strict JSON, don't train on prompts and don't keep them.
            extra_body={"provider": {"require_parameters": True, "data_collection": "deny", "zdr": s.openrouter_zdr}},
        )
    if provider == "groq":
        from app.providers.chat_llm import ChatJSONLLM
        return ChatJSONLLM(
            name="groq", url="https://api.groq.com/openai/v1/chat/completions",
            api_key=s.groq_api_key, model=s.groq_model,
        )
    from app.providers.mock import MockLLM
    return MockLLM()


def get_tts() -> TTSProvider:
    s = get_settings()
    if s.tts_provider == "sarvam":
        from app.providers.sarvam_tts import SarvamTTS
        return SarvamTTS(
            api_key=s.sarvam_api_key, model=s.sarvam_model,
            pace=s.sarvam_pace, temperature=s.sarvam_temperature,
        )
    from app.providers.mock import MockTTS
    return MockTTS()
