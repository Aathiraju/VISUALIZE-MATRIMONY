"""LangGraph orchestration for video generation.

graph_intro.py   - wires the nodes into the intro-video graph
runner.py        - runs / resumes a job with a Postgres checkpointer
state.py         - graph state (small, serialisable, checkpointed)
context.py       - runtime dependencies (LLM, TTS, storage, settings) - never checkpointed
repository.py    - the only place nodes touch the database
nodes/           - one file per node
"""
