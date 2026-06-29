-- Guised Up — Part D: SQL Challenge
-- Dialect: PostgreSQL 16 (matches the app's database).
-- Schema reference:
--   users(id, name, username, email, ...)
--   posts(id, user_id, body, image_url, authenticity_score, created_at, ...)
--   interactions(id, user_id, post_id, type ∈ {'view','reply','reaction'}, created_at)
--
-- Supporting indexes that make these efficient (created by the migrations):
--   interactions(user_id, created_at)   -- D1, D2
--   interactions(post_id, type)         -- D3
--   posts(user_id), posts(created_at)   -- D2, D4
-- =============================================================================


-- D1 — Top 10 most active users in the last 7 days, by total interactions
--      (views + replies + reactions all count as interactions).
-- -----------------------------------------------------------------------------
SELECT
    u.id                 AS user_id,
    u.username,
    u.email,
    COUNT(*)             AS total_interactions,
    COUNT(*) FILTER (WHERE i.type = 'view')     AS views,
    COUNT(*) FILTER (WHERE i.type = 'reply')    AS replies,
    COUNT(*) FILTER (WHERE i.type = 'reaction') AS reactions
FROM users u
JOIN interactions i ON i.user_id = u.id
WHERE i.created_at >= now() - INTERVAL '7 days'
GROUP BY u.id, u.username, u.email
ORDER BY total_interactions DESC
LIMIT 10;


-- D2 — For a given user (:user_id), return posts from the authors they interact
--      with most, ordered by that interaction frequency (desc), restricted to
--      posts created in the last 30 days.
-- -----------------------------------------------------------------------------
WITH author_affinity AS (
    SELECT
        p.user_id           AS author_id,
        COUNT(*)            AS interaction_count
    FROM interactions i
    JOIN posts p ON p.id = i.post_id
    WHERE i.user_id = :user_id            -- the viewer whose graph we're exploring
    GROUP BY p.user_id
)
SELECT
    po.id                   AS post_id,
    po.user_id              AS author_id,
    po.body,
    po.created_at,
    aa.interaction_count
FROM posts po
JOIN author_affinity aa ON aa.author_id = po.user_id
WHERE po.created_at >= now() - INTERVAL '30 days'
ORDER BY aa.interaction_count DESC, po.created_at DESC;


-- D3 — Posts viewed more than 100 times but with zero reactions
--      ("seen a lot, resonated with no one"). Returns post_id, author_id,
--      view_count, created_at.
-- -----------------------------------------------------------------------------
SELECT
    p.id                                         AS post_id,
    p.user_id                                    AS author_id,
    COUNT(*) FILTER (WHERE i.type = 'view')      AS view_count,
    p.created_at
FROM posts p
JOIN interactions i ON i.post_id = p.id
GROUP BY p.id, p.user_id, p.created_at
HAVING COUNT(*) FILTER (WHERE i.type = 'view') > 100
   AND COUNT(*) FILTER (WHERE i.type = 'reaction') = 0
ORDER BY view_count DESC;


-- D4 — Potential spam: users who created more than 20 posts in the last 24 hours.
--      Includes their email and post count.
-- -----------------------------------------------------------------------------
SELECT
    u.id            AS user_id,
    u.email,
    COUNT(p.id)     AS post_count
FROM users u
JOIN posts p ON p.user_id = u.id
WHERE p.created_at >= now() - INTERVAL '24 hours'
GROUP BY u.id, u.email
HAVING COUNT(p.id) > 20
ORDER BY post_count DESC;
