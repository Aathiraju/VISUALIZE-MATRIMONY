import functools
import logging
import time

log = logging.getLogger("pipeline")


def traced(name: str):
    """Log start, end and duration of a node. functools.wraps keeps the signature,
    so LangGraph still injects `runtime` into the wrapped node."""
    def deco(fn):
        @functools.wraps(fn)
        async def wrapper(state, *args, **kwargs):
            job = state.get("job_id", "?")
            t = time.perf_counter()
            log.info("node=%s job=%s start", name, job)
            try:
                out = await fn(state, *args, **kwargs)
            except Exception as e:
                log.warning("node=%s job=%s error after %.1fs: %s", name, job, time.perf_counter() - t, e)
                raise
            log.info("node=%s job=%s done in %.1fs", name, job, time.perf_counter() - t)
            return out
        return wrapper
    return deco
