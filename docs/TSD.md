# Technical Solution Document — Real Connections Feed

**Guised Up · Full-Stack Take-Home**
**Author:** Vishal · **Date:** 2026-06-20

---

## 0. TL;DR

I built a working, fully reproducible vertical slice of the **Real Connections Feed**: a
personalized feed that deliberately ignores popularity and instead ranks on **authenticity,
relationship depth, semantic similarity, and time decay**, plus **natural-language semantic
search**.

- **Backend:** Laravel 13 (API + Sanctum auth + ranking) + a small **Python/FastAPI** service for
  embeddings & authenticity NLP.
- **Datastore:** **PostgreSQL 16 + pgvector** — one system that is *both* the SQL database and the
  vector DB.
- **Mobile:** React Native **CLI** (0.86, TypeScript) — a single, intentional Feed screen.
- **Everything runs free & offline:** `docker compose up` boots the whole stack; embeddings use a
  deterministic hashed model by default (no API credits, no model download), with a one-env-var
  swap to a real `sentence-transformers` model.
- **Verified, not just written:** 14 Laravel feature tests, 5 Python tests, 8 RN tests all pass; the
  live API and all 4 SQL queries were run against the real database (transcripts in the README).

---

## 1. Reading the brief — what "Real Connections" actually means

The brief is explicit that this is **not** an engagement feed. That single constraint drives every
decision below. The ranking function contains **zero** terms for likes/shares/comment counts.
"Reactions" exist only as a *relationship* signal (did *you* engage with *this author*), never as a
global popularity score. The four signals the brief names map 1:1 to four normalized terms in the
ranking formula, combined by tunable weights.

| Brief signal          | How I model it                                                              |
|-----------------------|------------------------------------------------------------------------------|
| Authenticity          | NLP genuineness score of the text (− penalty for a filtered image)           |
| Relationship depth    | Recency/type-weighted count of *your* interactions with the author          |
| Semantic similarity   | Cosine similarity between the post embedding and *your* interest vector      |
| Time decay            | Exponential decay on post age, low weight so it only breaks ties             |

---

## 2. System architecture

```
                       ┌─────────────────────────────┐
                       │   React Native CLI (0.86)    │
                       │   Feed screen: list, search, │
                       │   infinite scroll, reactions │
                       └──────────────┬──────────────┘
                                      │  HTTPS / JSON  (Bearer token)
                                      ▼
                ┌──────────────────────────────────────────┐
                │            Laravel 13  API                 │
                │  Sanctum auth · validation · controllers   │
                │  ┌──────────────────────────────────────┐ │
                │  │ FeedRanker / VectorSearch /            │ │
                │  │ InterestVector / EmbeddingClient       │ │
                │  └───────┬───────────────────┬───────────┘ │
                └──────────┼───────────────────┼─────────────┘
                  SQL +    │                   │  HTTP POST /embed
                  pgvector │                   ▼
                  (<=>)    │       ┌────────────────────────────┐
                           │       │  Python FastAPI service     │
                           │       │  text → 384-d vector        │
                           │       │  text → authenticity score  │
                           │       │  hashed (default) | MiniLM   │
                           │       └────────────────────────────┘
                           ▼
                ┌──────────────────────────────────────────┐
                │   PostgreSQL 16 + pgvector                 │
                │   users · posts(embedding vector(384)) ·   │
                │   interactions     + HNSW ANN index        │
                └──────────────────────────────────────────┘
```

**Why split Laravel + Python?** The brief explicitly invites it ("Python can be used for ML/embedding
tasks; Laravel for the main API layer"). Laravel owns orchestration, auth, validation, and the
ranking SQL; Python owns NLP, where the ecosystem lives. The boundary is one tiny HTTP contract
(`POST /embed`), so either side can evolve (or the model can be swapped) independently. Laravel also
has an **in-process PHP fallback** embedder, so a flaky Python service degrades gracefully instead of
failing writes, and the test suite runs with no network at all.

---

## 3. Database schema

PostgreSQL 16. Migrations are in `backend/database/migrations` and are fully reproducible
(`docker compose up` runs them automatically). pgvector is enabled by a migration
(`CREATE EXTENSION vector`).

```
users
  id              bigserial PK
  name            varchar
  username        varchar  UNIQUE        -- shown in the feed
  avatar_url      varchar  NULL
  email           varchar  UNIQUE
  password        varchar  (bcrypt)
  timestamps

posts
  id                  bigserial PK
  user_id             bigint  FK → users(id)  ON DELETE CASCADE
  body                text
  image_url           varchar NULL
  has_filter          boolean  default false   -- client flag: was the image filtered/over-edited
  text_authenticity   real                      -- NLP genuineness of the text (0..1)
  authenticity_score  real                      -- combined score the feed ranks on (0..1)
  embedding           vector(384)  NULL         -- pgvector column
  timestamps
  INDEX (user_id)            -- author lookups / "exclude my own posts"
  INDEX (created_at)         -- time-decay scans
  INDEX (authenticity_score) -- authenticity ordering
  INDEX HNSW (embedding vector_cosine_ops)  -- approximate nearest-neighbour search

interactions
  id          bigserial PK
  user_id     bigint  FK → users(id)  ON DELETE CASCADE   -- who interacted
  post_id     bigint  FK → posts(id)  ON DELETE CASCADE   -- with which post
  type        enum('view','reply','reaction')
  timestamps
  INDEX (user_id, created_at)   -- "my interactions, grouped by author" (relationship depth, D1, D2)
  INDEX (post_id, type)         -- per-post type counts (reaction count, D3)
```

**Design notes**

- **Authenticity is precomputed at write time**, not at read time. Ranking thousands of feed rows
  must not call the NLP service per row, so the expensive part happens once on `POST /api/posts`.
- **`interactions` is an append-only event log**, not a unique-per-(user,post) row. Relationship
  depth is fundamentally about *frequency and recency* of genuine engagement, so we keep every event
  and decay it, rather than storing a single boolean "liked".
- **`vector(384)`** matches both embedding backends (hashed and MiniLM) so the column never changes.

---

## 4. Vector embeddings & vector DB

### 4.1 Which vector DB — and why pgvector

| Option              | Verdict for this project                                                       |
|---------------------|--------------------------------------------------------------------------------|
| Pinecone / Weaviate (managed) | Costs money / API keys → violates the "free" constraint; extra infra.   |
| Qdrant / Chroma     | Great, but a *second* datastore to run, seed, back up, and keep consistent with SQL. |
| **pgvector** ✅      | The vector index lives **inside Postgres**, next to `users`/`posts`/`interactions`. |

**pgvector wins because the feed is a join, not a pure vector lookup.** Ranking needs the embedding
*and* relationship counts *and* authenticity *and* `created_at` for the same posts. With pgvector
that's **one SQL query** with a `<=>` cosine operator term — no cross-store fan-out, no syncing a
vector index against the source of truth, transactional writes, and it's free and open source. I use
an **HNSW** index (`vector_cosine_ops`) for fast approximate nearest-neighbour search.

### 4.2 The embedding model (and the honest "mock")

The brief allows mocking embeddings if you lack API credits. I went one better: the default
**`hashed` backend** is a *real, deterministic* vector space, not random noise. It applies the
**hashing trick** over word unigrams + bigrams into 384 dims with signed buckets, then L2-normalizes.
Cosine similarity therefore reflects shared vocabulary — so semantic search and the similarity signal
genuinely rank related posts above unrelated ones (verified in tests and live). It needs **no model
download, no GPU, no credits**, and is byte-reproducible (great for CI and the seeder).

**The real-model swap is one env var.** Set `EMBEDDING_BACKEND=sentence_transformers` and the Python
service loads `all-MiniLM-L6-v2` (384-d, also free/open) for true semantic embeddings. Same output
dimension ⇒ **zero schema/code changes** elsewhere. In production I'd run MiniLM (or a domain
fine-tune); the hashed backend is the offline/dev/test default.

> Trade-off being explicit: hashed embeddings capture lexical/semantic overlap well enough to
> demonstrate and test the feature end-to-end, but they don't capture deep paraphrase ("hilarious"
> ≈ "funny"). MiniLM does. The architecture is identical either way — only the backend flag changes.

---

## 5. API design

Auth is **Laravel Sanctum** bearer tokens. `POST /api/login` exchanges email+password for a token;
all feature endpoints sit behind `auth:sanctum`. (Scope is a single mobile screen, so the RN app
bootstraps a session by logging in with a seeded user; a production app adds a register/login flow.)

| Method & path            | Auth | Purpose |
|--------------------------|------|---------|
| `POST /api/login`        | —    | Get a Sanctum token. |
| `POST /api/posts`        | ✅   | Create a post; auto-embeds the text and stores the vector + authenticity. |
| `GET  /api/feed?page=N`  | ✅   | Personalized ranked feed, **20/page**, with pagination meta. |
| `GET  /api/search?q=...` | ✅   | NL semantic search, **top 10** by vector similarity. |
| `POST /api/interactions` | ✅   | Log a `view`/`reply`/`reaction` (feeds relationship depth). |
| `GET  /api/me`, `POST /api/logout` | ✅ | Session helpers. |

**Example — `GET /api/feed`** (a feed item; `ranking` is surfaced for transparency/debugging):

```jsonc
{
  "data": [
    {
      "id": 1,
      "body": "spent last week backpacking through the mountains in nepal...",
      "image_url": null,
      "has_filter": false,
      "authenticity_score": 1.0,
      "reaction_count": 3,
      "created_at": "2026-06-20T15:07:00.000000Z",
      "author": { "id": 2, "name": "Sam Okonkwo", "username": "sam", "avatar_url": null },
      "ranking": { "score": 0.874, "similarity": 0.64, "relationship": 1.0,
                   "authenticity": 1.0, "recency": 1.0 }
    }
  ],
  "pagination": { "current_page": 1, "per_page": 20, "total": 15,
                  "last_page": 1, "has_more": false }
}
```

**`POST /api/posts`** request: `{ "body": "...", "image_url": "https://… (optional)", "has_filter": false }`
→ `201` with the created post and which embedding backend was used.

**`POST /api/interactions`** request: `{ "post_id": 1, "type": "reaction" }` → `201`.

Validation is enforced (e.g. `type ∈ {view,reply,reaction}`, `body` required, `q` required) and
returns `422` with field errors.

---

## 6. Feed ranking algorithm

### 6.1 Plain English

For the signed-in viewer, score every candidate post (excluding their own) as a weighted blend of
four signals, each normalized to `0..1`:

1. **Semantic similarity (0.35)** — How close is this post to what you actually engage with? We build
   your *interest vector* (a recency- and type-weighted average of the embeddings of posts you've
   interacted with) and take cosine similarity to the post. New users with no history get a neutral
   `0.5` so the feed falls back to relationship + authenticity + recency.
2. **Relationship depth (0.30)** — How genuinely connected are you to the author? Sum *your*
   interactions with that author, weighting a **reply (4) > reaction (3) > view (1)** and decaying
   older interactions, squashed to `0..1`. This is "people you interact with, not just follow".
3. **Authenticity (0.20)** — The post's precomputed genuineness (high for plain, human text; low for
   hashtag walls / link-drops / SHOUTING / emoji spam; further reduced if the image was filtered).
4. **Recency (0.15)** — Exponential time decay (~3-day scale). Low weight on purpose: newer is
   preferred, **but not at the expense of relevance**, exactly as the brief requires.

Weights are constants in one place (`FeedRanker`) — the knobs a PM/data team would tune.

### 6.2 Pseudocode

```
interest = weighted_avg( embedding(p) for p in viewer.recent_interactions,
                          weight = type_weight(interaction) )   # null if none

for post in posts where post.author != viewer:
    sim  = interest ? clamp01(cosine(post.embedding, interest)) : 0.5
    rel  = clamp01( Σ over viewer.interactions_with(post.author)
                     [ type_weight * exp(-age_hours / REL_TAU) ] / REL_NORM )
    auth = post.authenticity_score
    rec  = exp( -age_hours(post) / TIME_TAU )
    score = 0.35*sim + 0.30*rel + 0.20*auth + 0.15*rec

return posts sorted by score desc, created_at desc   # paginated 20/page
```

In practice this is **one parameterized SQL query** (pgvector `<=>` for `sim`, a grouped subquery for
`rel`, arithmetic for `auth`/`rec`), so ranking happens in the database, not in PHP loops.

### 6.3 Does it work? (live result, seeded data)

Viewer **Alex** interacts heavily with **Sam** (close friend), barely with **Jordan**, never with the
**PromoDeals** spam account:

```
sam     score=0.874 sim=0.64 rel=1.00 auth=1.00 rec=1.00 | spent last week backpacking ...
sam     score=0.852 sim=0.61 rel=1.00 auth=0.95 rec=1.00 | funny story from our trip ...
jordan  score=0.447 sim=0.19 rel=0.10 auth=1.00 rec=1.00 | a quiet weekend hiking ...
...PromoDeals spam ranks at the bottom despite being just as recent.
```

Search for *"funny travel stories from last week"* returns Sam's "funny story from our trip…" first —
a semantic, not keyword, match.

---

## 7. AI agentic tools — how I actually used them (honest)

I used **Claude Code** (Anthropic's agentic CLI, Opus 4.8) as the primary driver, exactly as the
brief wants — to move fast and reach high efficiency. Concretely:

- **Scaffolding & boilerplate:** generated the Laravel project (via the Composer Docker image), the RN
  CLI app, migrations, factories, controllers, and the FastAPI service — the ~70% that is mechanical.
- **The hard 30% I directed deliberately:** the ranking formula and its single-query SQL form, the
  pgvector integration, the embedding-backend abstraction with a graceful PHP fallback, and the test
  design. I made the architectural calls (pgvector over a separate vector DB, hashed-default embedding,
  Laravel+Python split); the agent executed and I reviewed.
- **Debugging in the loop:** when the live API rejected logins, I had the agent bisect it
  systematically (in-process kernel vs HTTP, env inspection) and we found Laravel's `env()` was reading
  the baked SQLite `.env` rather than Docker's injected env vars — fixed by setting the real values in
  `.env`. This is documented because it's a genuinely useful lesson about Laravel config precedence.
- **Verification, not vibes:** every part was *run*. Backend tests (14), Python tests (5), RN tests
  (8), a live end-to-end curl walkthrough, and all four SQL queries executed against the real DB
  (D3/D4 proven with rolled-back fixtures since the seed has no spam/100-view posts).

**Efficiency:** the whole stack — TSD, 3 services, tests, and a styled mobile screen — came together
in well under the day, with the time spent on judgment (ranking math, data model, trade-offs) rather
than typing. That's the 80%+ leverage the brief is asking for.

---

## 8. Trade-offs & assumptions

- **Hashed embeddings by default.** Free, offline, reproducible, and good enough to demonstrate and
  test real ranking. Production swaps to `all-MiniLM-L6-v2` via one env var (§4.2). Stated openly as
  the brief allows.
- **pgvector over a dedicated vector DB.** Simplicity and transactional consistency for a feed that is
  a join. At very large scale you might shard the ANN index into Qdrant/Milvus; the `EmbeddingClient`
  + `VectorSearch` boundary makes that a contained change.
- **Interest vector computed per request in PHP** from the last 100 interactions. Simple and correct;
  at scale I'd cache it per user (Redis) or precompute it on interaction writes.
- **Authenticity is heuristic.** A transparent, debuggable rule set (hashtag density, links, caps,
  emoji spam, promo vocabulary, filter flag). A real system would train a classifier on labeled data
  and add image-model signals for "less-polished images"; `has_filter` is the stand-in for that input.
- **Auth scope.** One Feed screen ⇒ the app logs in as a seeded user to obtain a token; no register
  flow. Sanctum is wired correctly and all endpoints are protected.
- **Feed excludes the viewer's own posts** and does not yet de-duplicate "already seen" posts across
  sessions — a natural next step (track `view` interactions to fade seen content).
- **Pagination is offset-based** (`page`/`per_page`) per the brief's "20 per page". A production feed
  would move to keyset/seek pagination to stay stable as new posts arrive.

---

## 9. What I'd do next (if this were day 2)

Redis-cached interest vectors; a learned authenticity classifier + an image-aesthetics model for the
"less-polished images" signal; keyset pagination + a "seen" decay; per-user weight personalization;
and observability on score distributions to tune the four weights against real engagement-quality
metrics (not vanity metrics).
