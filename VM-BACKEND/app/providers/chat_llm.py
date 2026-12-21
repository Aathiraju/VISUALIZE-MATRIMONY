"""One client for OpenAI-compatible chat APIs (OpenRouter, Groq) that return strict JSON."""
import json
import re

import httpx

from app.providers.base import Script
from app.providers.prompts import SCRIPT_JSON_SCHEMA, SYSTEM_PROMPT, intro_user_prompt
from app.providers.retry import post_with_retry


class ChatJSONLLM:
    def __init__(self, name: str, url: str, api_key: str, model: str,
                 extra_body: dict | None = None, extra_headers: dict | None = None):
        if not model:
            raise RuntimeError(f"No model configured for {name}. Set {name.upper()}_MODEL in .env")
        self.name = name
        self.url = url
        self.model = model
        self.headers = {"Authorization": f"Bearer {api_key}", **(extra_headers or {})}
        self.extra_body = extra_body or {}

    async def generate_intro_script(self, profile: dict, scene_count: int, feedback: str | None = None) -> Script:
        payload = {
            "model": self.model,
            # Cap the reply: without it OpenRouter reserves the model's maximum,
            # which fails on low-credit accounts. A 3-scene script needs ~1.5K tokens.
            "max_tokens": 4000,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": intro_user_prompt(profile, scene_count, feedback)},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "intro_script", "strict": True, "schema": SCRIPT_JSON_SCHEMA},
            },
            **self.extra_body,
        }
        async with httpx.AsyncClient(timeout=httpx.Timeout(120.0, connect=10.0)) as client:
            resp = await post_with_retry(client, self.name, self.url, json=payload, headers=self.headers)
        body = resp.json()
        try:
            content = body["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError):
            raise RuntimeError(f"{self.name}: unexpected response {str(body)[:300]}")
        return Script.model_validate(json.loads(_strip_fences(content)))


def _strip_fences(text: str) -> str:
    """Some models wrap JSON in ```json fences even in JSON mode."""
    m = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    return m.group(1) if m else text
