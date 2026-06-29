"""
Text → vector embeddings + authenticity scoring.

Two backends are supported, selected at runtime via the EMBEDDING_BACKEND env var:

  - "hashed"  (default): a fully deterministic, dependency-free embedding built
                with the hashing trick over word unigrams + bigrams. Needs no
                model download, no GPU, no API credits, runs offline in CI, and
                is byte-for-byte reproducible. This is the documented "mock"
                allowed by the brief — but it is a *real* vector space: cosine
                similarity reflects shared vocabulary, so semantic search and
                the feed's similarity signal genuinely work.

  - "sentence_transformers": loads `all-MiniLM-L6-v2` (384-d) for true semantic
                embeddings. Opt-in because it pulls ~90MB of weights + torch.
                Same output dimension as the hashed backend, so the pgvector
                column and the rest of the system are unchanged — a pure swap.

Keeping both behind one interface means the TSD's "swap the embedding model"
story is a one-line env change, not a migration.
"""
from __future__ import annotations

import hashlib
import math
import os
import re
from functools import lru_cache
from typing import List

# 384 matches all-MiniLM-L6-v2 so the two backends are interchangeable and the
# pgvector column dimension never has to change.
EMBEDDING_DIM = 384

_TOKEN_RE = re.compile(r"[a-z0-9']+")
_PROMO_WORDS = {
    "buy", "sale", "discount", "promo", "giveaway", "free", "deal", "offer",
    "subscribe", "click", "link", "bio", "dm", "follow", "followback", "f4f",
    "sponsored", "ad", "affiliate", "shop", "code", "coupon", "earn", "crypto",
    "investment", "guaranteed", "winner", "congratulations", "limited",
}


def _tokenize(text: str) -> List[str]:
    return _TOKEN_RE.findall(text.lower())


def _stable_hash(token: str) -> int:
    """A process-independent hash. Python's built-in hash() is salted per run,
    which would make embeddings non-reproducible across restarts."""
    digest = hashlib.blake2b(token.encode("utf-8"), digest_size=8).digest()
    return int.from_bytes(digest, "big")


def hashed_embedding(text: str) -> List[float]:
    """Feature-hashing embedding over unigrams + bigrams, L2-normalized."""
    vec = [0.0] * EMBEDDING_DIM
    tokens = _tokenize(text)
    if not tokens:
        return vec

    grams = list(tokens)
    grams += [f"{a}_{b}" for a, b in zip(tokens, tokens[1:])]  # bigrams add a little word-order signal

    for gram in grams:
        h = _stable_hash(gram)
        idx = h % EMBEDDING_DIM
        sign = 1.0 if (h >> 17) & 1 else -1.0  # signed hashing reduces collision bias
        vec[idx] += sign

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [v / norm for v in vec]
    return vec


def authenticity_score(text: str) -> float:
    """Heuristic 0..1 — how 'genuine' the *text* reads. Higher = more authentic.

    Penalizes the markers of polished/promotional content the brief wants
    ranked DOWN: hashtag walls, link-dropping, SHOUTING, emoji spam, and
    marketing vocabulary. The image-polish/filter side of authenticity is
    handled in Laravel (it owns the has_filter flag), then combined there.
    """
    if not text or not text.strip():
        return 0.5

    length = len(text)
    tokens = _tokenize(text)
    word_count = max(len(tokens), 1)

    hashtags = text.count("#")
    urls = len(re.findall(r"https?://|www\.", text))
    exclaims = text.count("!")
    emojis = len(re.findall(r"[\U0001F000-\U0001FAFF☀-➿]", text))
    letters = [c for c in text if c.isalpha()]
    caps_ratio = (sum(1 for c in letters if c.isupper()) / len(letters)) if letters else 0.0
    promo_hits = sum(1 for t in tokens if t in _PROMO_WORDS)

    penalty = 0.0
    penalty += min(hashtags / word_count, 0.5) * 0.6      # hashtag density
    penalty += min(urls, 3) * 0.12                        # link dropping
    penalty += min(exclaims / max(length / 40, 1), 1.0) * 0.15
    penalty += min(emojis / word_count, 0.5) * 0.4        # emoji spam
    penalty += max(caps_ratio - 0.3, 0) * 0.6             # SHOUTING (allow some)
    penalty += min(promo_hits / word_count, 0.5) * 1.0    # marketing vocabulary

    score = 1.0 - penalty
    return max(0.0, min(1.0, round(score, 4)))


@lru_cache(maxsize=1)
def _load_sentence_transformer():
    from sentence_transformers import SentenceTransformer  # imported lazily
    return SentenceTransformer("all-MiniLM-L6-v2")


def embed(text: str) -> List[float]:
    backend = os.getenv("EMBEDDING_BACKEND", "hashed").lower()
    if backend == "sentence_transformers":
        model = _load_sentence_transformer()
        return model.encode(text, normalize_embeddings=True).tolist()
    return hashed_embedding(text)


def active_backend() -> str:
    return os.getenv("EMBEDDING_BACKEND", "hashed").lower()
