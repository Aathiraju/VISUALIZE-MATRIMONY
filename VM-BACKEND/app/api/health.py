from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session

router = APIRouter(tags=["meta"])


@router.get("/api/health")
async def health(db: AsyncSession = Depends(get_session)):
    try:
        await db.execute(text("SELECT 1"))
        database = "ok"
    except Exception as e:
        database = f"error: {e.__class__.__name__}"
    s = get_settings()
    return {
        "status": "ok" if database == "ok" else "degraded",
        "database": database,
        "llm_provider": s.llm_provider,
        "tts_provider": s.tts_provider,
    }
