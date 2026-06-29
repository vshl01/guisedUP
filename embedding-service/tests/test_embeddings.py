"""Unit tests for the embedding + authenticity logic (free, offline, deterministic)."""
import math

from app.embeddings import (
    EMBEDDING_DIM,
    authenticity_score,
    hashed_embedding,
)


def _cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    return dot / (na * nb) if na and nb else 0.0


def test_embedding_shape_and_normalization():
    vec = hashed_embedding("a genuine little note about my morning coffee")
    assert len(vec) == EMBEDDING_DIM
    assert math.isclose(math.sqrt(sum(v * v for v in vec)), 1.0, rel_tol=1e-6)


def test_embedding_is_deterministic_across_calls():
    # Reproducibility is the whole point of the hashed backend.
    assert hashed_embedding("hiking in the alps") == hashed_embedding("hiking in the alps")


def test_similar_text_is_closer_than_unrelated_text():
    base = hashed_embedding("funny travel story from my trip to japan")
    similar = hashed_embedding("a hilarious travel tale from japan last week")
    unrelated = hashed_embedding("quarterly tax accounting spreadsheet formulas")
    assert _cosine(base, similar) > _cosine(base, unrelated)


def test_empty_text_returns_zero_vector():
    assert hashed_embedding("") == [0.0] * EMBEDDING_DIM


def test_authentic_text_scores_higher_than_promotional_spam():
    genuine = "honestly just tired today but my mom called and it made me smile"
    spam = "🔥🔥 BUY NOW!!! 50% DISCOUNT!! LINK IN BIO!! #sale #deal #promo #ad"
    assert authenticity_score(genuine) > authenticity_score(spam)
    assert authenticity_score(genuine) > 0.7
    assert authenticity_score(spam) < 0.4
