# Guised Up — Real Connections Feed

A full-stack vertical slice of Guised Up's **Real Connections Feed**: a personalized feed that ranks
on **authenticity, relationship depth, semantic similarity, and time decay** — never on likes/shares —
plus **natural-language semantic search**.

> 📄 **Technical Solution Document (Part A):** [`docs/TSD.md`](docs/TSD.md) — architecture, schema,
> embeddings & vector-DB choice, API design, the ranking algorithm, AI-tool usage, and trade-offs.

| Part | What | Where |
|------|------|-------|
| A | Technical Solution Document | [`docs/TSD.md`](docs/TSD.md) |
| B | Backend API (Laravel + Python, pgvector) | [`backend/`](backend/), [`embedding-service/`](embedding-service/) |
| C | React Native CLI Feed screen | [`frontend/`](frontend/) |
| D | SQL challenge queries | [`sql/queries.sql`](sql/queries.sql) |

Everything is **free and runs offline** — Postgres+pgvector, an open embedding model (deterministic
hashed by default, `all-MiniLM-L6-v2` optional), no paid APIs.

---

## Stack

- **PostgreSQL 16 + pgvector** — SQL database *and* vector DB in one (HNSW ANN index).
- **Laravel 13 (PHP 8.4)** — REST API, Sanctum token auth, feed ranking, semantic search.
- **Python 3.11 / FastAPI** — embeddings (text → 384-d vector) + authenticity scoring.
- **React Native CLI 0.86 (TypeScript)** — single, intentional Feed screen.

---

## Quick start — backend (one command)

**Prerequisites:** Docker Desktop. Nothing else (no local PHP/Python/Postgres needed).

```bash
docker compose up --build
```

This boots three services and **automatically runs migrations + seeds** demo data:

| Service | URL | Notes |
|---------|-----|-------|
| Laravel API | http://localhost:8000 | the API |
| Embedding service | http://localhost:8001 | `GET /health` |
| Postgres + pgvector | localhost:**5433** | host port 5433 → container 5432 |

> Ports 5432/8000 busy on your machine? The DB is published on **5433** to avoid clashes. Change the
> published ports in `docker-compose.yml` if 8000/8001/5433 collide.

### Seeded test users (password: `password`)

| email | role in the demo |
|-------|------------------|
| `alex@guisedup.test` | the viewer — close to Sam, distant from Jordan, ignores spam |
| `sam@guisedup.test` | Alex's close, authentic connection |
| `jordan@guisedup.test` | acquaintance |
| `promo@guisedup.test` | promotional/spam account (gets buried) |

### Try the API

```bash
# 1) get a token
TOKEN=$(curl -s -X POST localhost:8000/api/login \
  -H 'Content-Type: application/json' -H 'Accept: application/json' \
  -d '{"email":"alex@guisedup.test","password":"password"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')

# 2) personalized ranked feed (note Sam ranks top, spam at the bottom)
curl -s localhost:8000/api/feed -H "Authorization: Bearer $TOKEN" -H 'Accept: application/json'

# 3) natural-language semantic search
curl -s "localhost:8000/api/search?q=funny%20travel%20stories%20from%20last%20week" \
  -H "Authorization: Bearer $TOKEN" -H 'Accept: application/json'

# 4) create a post (auto-embedded) and log an interaction
curl -s -X POST localhost:8000/api/posts -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -H 'Accept: application/json' \
  -d '{"body":"just got back from a spontaneous road trip, best weekend ever"}'
curl -s -X POST localhost:8000/api/interactions -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -H 'Accept: application/json' \
  -d '{"post_id":1,"type":"reaction"}'
```

### API endpoints

| Method & path | Auth | Description |
|---------------|------|-------------|
| `POST /api/login` | — | Email+password → Sanctum bearer token. |
| `POST /api/posts` | ✅ | Create a post; auto-generates & stores its embedding + authenticity. |
| `GET  /api/feed?page=N` | ✅ | Personalized ranked feed, 20/page. |
| `GET  /api/search?q=...` | ✅ | NL semantic search, top 10 by vector similarity. |
| `POST /api/interactions` | ✅ | Log `view`/`reply`/`reaction` (feeds relationship depth). |

---

## Tests

```bash
# Make sure the stack is running first:
docker compose up -d

# Backend (Laravel feature tests, against Postgres+pgvector). 14 tests.
docker compose exec -T db psql -U guisedup -d guisedup -c "CREATE DATABASE guisedup_test;" || true
docker compose exec -T app php artisan test

# Embedding service (Python). 5 tests.
docker compose run --rm -v "$PWD/embedding-service/tests":/srv/tests embeddings \
  sh -lc 'cd /srv && python -m pytest tests/ -q'

# React Native (Jest). 8 tests.
cd frontend && npm install && npm test
```

All suites pass (14 + 5 + 8). The Laravel tests use the **in-process PHP embedder** (`EMBEDDING_DRIVER=local`
in `phpunit.xml`) so they need **no network and no Python service**, and run against a dedicated
`guisedup_test` database.

---

## Frontend — React Native CLI

A single, intentionally designed **Feed screen**: paginated feed with **infinite scroll**, a top
**semantic search bar** (debounced, results inline), post cards (avatar, name, `@username`, body,
optional image, time-ago, **reaction button** with optimistic update, authenticity badge), and
graceful **loading / empty / error** states with retry.

**UI polish (built on RN's core `Animated`/`LayoutAnimation` — zero native deps, so the build
stays solid):**
- **Staggered card entrance** (fade + rise) and a **reaction "pop" + floating-heart burst**.
- **"Why this"** — an expandable, animated breakdown of the four ranking signals per post
  (similarity / relationship / authenticity / recency), making the feed's logic legible. This is
  the product thesis, visualized.
- **Shimmer skeletons** while loading instead of a bare spinner; animated empty/error states.
- **Collapsing header** on scroll, **focus-animated search bar**, and feed↔search **cross-fade**.
- **View tracking** — posts log a `view` interaction as they scroll into view, feeding the
  relationship-depth signal (the `POST /api/interactions` `view` type, now wired end-to-end).

```bash
cd frontend
npm install
# iOS (macOS): install CocoaPods deps once, then run
bundle install && bundle exec pod install --project-directory=ios   # or: npx pod-install
npm run ios
# Android (emulator running):
npm run android
```

- The app talks to the backend at `http://localhost:8000` (iOS sim) / `http://10.0.2.2:8000`
  (Android emulator). For a physical device, call `setApiBaseUrl('http://<your-LAN-IP>:8000')`.
- Scope is one screen, so the app **bootstraps a session by logging in as `alex`**
  (`src/api/client.ts`) to obtain a token, then loads the feed.

```
frontend/src
  api/        client.ts (fetch + auth), types.ts
  components/ PostCard, SearchBar, Avatar, AuthenticityPill, StateView
  hooks/      useFeed.ts (pagination, refresh, infinite scroll, optimistic react)
  screens/    FeedScreen.tsx (feed + search modes)
  theme.ts    design tokens
```

---

## SQL challenge — `sql/queries.sql`

Four PostgreSQL queries (D1–D4): top active users (7d), a user's most-interacted authors' recent
posts, high-view/zero-reaction posts, and spam detection (>20 posts/24h). All were **run against the
live database**; D3/D4 verified with rolled-back fixtures since the seed has no spam / 100-view posts.

```bash
docker compose exec -T db psql -U guisedup -d guisedup -f /dev/stdin < sql/queries.sql
```

---

## Configuration

See [`.env.example`](.env.example) for the full list. The backend's effective config lives in
`backend/.env` (already set for the Docker network: `DB_HOST=db`, `EMBEDDING_SERVICE_URL=http://embeddings:8001`).
To use the **real embedding model** instead of the hashed default, set `EMBEDDING_BACKEND=sentence_transformers`
on the `embeddings` service and uncomment `sentence-transformers` in `embedding-service/requirements.txt`.

---

## Repository layout

```
.
├── docs/TSD.md             # Part A — Technical Solution Document
├── docker-compose.yml      # full stack: db + embeddings + app
├── backend/                # Part B — Laravel 13 API (Sanctum, pgvector, ranking)
├── embedding-service/      # Part B — Python FastAPI embeddings + authenticity
├── frontend/               # Part C — React Native CLI Feed screen
├── sql/queries.sql         # Part D — SQL challenge
└── .env.example
```

## Notes / partial-completion honesty

- The default embedding backend is a deterministic **hashed** model (free/offline). It ranks related
  content correctly but doesn't capture deep paraphrase — swap to `all-MiniLM-L6-v2` for that (§4.2 of
  the TSD). One env var, no schema change.
- Auth is a single login flow (no register screen) because the mobile scope is one screen.
- Everything claimed here was executed and verified; see the TSD §7 for how AI tooling was used.
