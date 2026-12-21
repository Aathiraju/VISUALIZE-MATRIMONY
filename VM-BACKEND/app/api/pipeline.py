from fastapi import APIRouter

from app.pipeline.runner import intro_graph_mermaid

router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])


@router.get("/graph")
def intro_graph():
    """The LangGraph intro-video pipeline as a Mermaid diagram (paste into mermaid.live)."""
    return {"mermaid": intro_graph_mermaid()}
