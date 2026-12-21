"""Runtime dependencies handed to every node via LangGraph's runtime context.

They are not part of the state, so they are never checkpointed and can be swapped
(mock <-> real providers, local <-> S3 storage) without touching any node.
"""
from dataclasses import dataclass

from app.config import Settings, get_settings
from app.providers import get_llm, get_tts
from app.providers.base import LLMProvider, TTSProvider
from app.services.storage import LocalStorage, get_storage


@dataclass(frozen=True)
class PipelineContext:
    llm: LLMProvider
    tts: TTSProvider
    storage: LocalStorage
    settings: Settings


def build_context() -> PipelineContext:
    return PipelineContext(llm=get_llm(), tts=get_tts(), storage=get_storage(), settings=get_settings())
