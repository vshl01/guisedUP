"""
Guised Up — Embedding microservice (FastAPI).

A small, single-responsibility Python service: turn text into a vector + an
authenticity score. Laravel calls this on post-create and on search. Keeping
NLP in Python (where the ML ecosystem lives) and orchestration in Laravel is
the separation the brief asks for.
"""
from __future__ import annotations

from fastapi import FastAPI
from pydantic import BaseModel, Field

from .embeddings import EMBEDDING_DIM, active_backend, authenticity_score, embed

app = FastAPI(title="Guised Up Embedding Service", version="1.0.0")


class EmbedRequest(BaseModel):
    text: str = Field(default="", max_length=20000)


class EmbedResponse(BaseModel):
    embedding: list[float]
    authenticity_score: float
    dim: int
    backend: str


class BatchEmbedRequest(BaseModel):
    texts: list[str] = Field(default_factory=list)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "backend": active_backend(), "dim": EMBEDDING_DIM}


@app.post("/embed", response_model=EmbedResponse)
def create_embedding(req: EmbedRequest) -> EmbedResponse:
    return EmbedResponse(
        embedding=embed(req.text),
        authenticity_score=authenticity_score(req.text),
        dim=EMBEDDING_DIM,
        backend=active_backend(),
    )


@app.post("/embed/batch")
def create_embeddings(req: BatchEmbedRequest) -> dict:
    items = [
        {"embedding": embed(t), "authenticity_score": authenticity_score(t)}
        for t in req.texts
    ]
    return {"items": items, "dim": EMBEDDING_DIM, "backend": active_backend()}
