import asyncio
import logging

import httpx

log = logging.getLogger(__name__)

RETRY_STATUS = {408, 429, 500, 502, 503, 504}


async def post_with_retry(client: httpx.AsyncClient, name: str, url: str, attempts: int = 3, **kwargs) -> httpx.Response:
    """POST with backoff on rate limits, server errors and timeouts. Never retries 4xx input errors."""
    for attempt in range(1, attempts + 1):
        try:
            resp = await client.post(url, **kwargs)
        except (httpx.TimeoutException, httpx.TransportError) as e:
            if attempt == attempts:
                raise RuntimeError(f"{name}: network error after {attempts} tries ({e.__class__.__name__})")
            log.warning("%s: %s, retrying (%d/%d)", name, e.__class__.__name__, attempt, attempts)
        else:
            if resp.status_code == 200:
                return resp
            if resp.status_code in (401, 403):
                raise RuntimeError(f"{name}: API key rejected ({resp.status_code}). Check the key in .env")
            if resp.status_code not in RETRY_STATUS or attempt == attempts:
                raise RuntimeError(f"{name} error {resp.status_code}: {resp.text[:500]}")
            log.warning("%s: HTTP %d, retrying (%d/%d)", name, resp.status_code, attempt, attempts)
        await asyncio.sleep(2 ** attempt)
    raise AssertionError("unreachable")
