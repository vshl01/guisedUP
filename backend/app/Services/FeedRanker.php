<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

/**
 * The "Real Connections" ranking engine.
 *
 * Unlike an engagement feed, NOTHING here rewards raw popularity. A post's score
 * for a given viewer is a weighted blend of four signals, all normalized to 0..1:
 *
 *   score = W_SIM  * semantic_similarity   (does this match what you care about?)
 *         + W_REL  * relationship_depth    (do you genuinely interact with the author?)
 *         + W_AUTH * authenticity          (is the post genuine vs polished/promotional?)
 *         + W_TIME * recency               (newer, but never at the expense of the above)
 *
 * - semantic_similarity: cosine between the post's embedding and the viewer's
 *   "interest vector" (a recency/type-weighted average of the embeddings of posts
 *   they've interacted with). Computed in Postgres via pgvector's `<=>` operator,
 *   so the HNSW index does the heavy lifting.
 * - relationship_depth: recency-weighted sum of the viewer's interactions with
 *   each author (a reply counts more than a reaction, which counts more than a
 *   view), squashed to 0..1.
 * - authenticity: precomputed at post-creation from the text (NLP heuristic) and
 *   the image filter flag.
 * - recency: exponential time decay with a configurable half-life.
 */
class FeedRanker
{
    // Signal weights — sum to 1.0. Tuned so relevance + relationship dominate,
    // recency only breaks ties. These are the knobs a PM/data team would tune.
    private const W_SIM = 0.35;
    private const W_REL = 0.30;
    private const W_AUTH = 0.20;
    private const W_TIME = 0.15;

    private const TIME_TAU_HOURS = 72.0;   // feed recency half-life-ish (~3 days)
    private const REL_TAU_HOURS = 168.0;   // relationship recency window (~7 days)
    private const REL_NORM = 10.0;         // interactions needed to "max out" closeness

    public function __construct(
        private readonly InterestVector $interest,
    ) {}

    public function paginate(User $user, int $perPage = 20, int $page = 1): LengthAwarePaginator
    {
        $interest = $this->interest->for($user);
        $offset = ($page - 1) * $perPage;

        $simExpr = $interest !== null
            ? 'GREATEST(0, 1 - (p.embedding <=> CAST(:interest AS vector)))'
            : '0.5'; // neutral when we don't yet know the viewer's interests

        $relSub = <<<SQL
            SELECT po.user_id AS author_id,
                   LEAST(1.0, SUM(
                       (CASE i.type WHEN 'reaction' THEN 3 WHEN 'reply' THEN 4 ELSE 1 END)
                       * EXP(-EXTRACT(EPOCH FROM (now() - i.created_at)) / 3600.0 / :rel_tau)
                   ) / :rel_norm) AS rel_score
            FROM interactions i
            JOIN posts po ON po.id = i.post_id
            WHERE i.user_id = :uid_rel
            GROUP BY po.user_id
        SQL;

        $sql = <<<SQL
            SELECT s.*,
                   (:w_sim * s.sim + :w_rel * s.rel + :w_auth * s.auth + :w_time * s.recency) AS score
            FROM (
                SELECT p.id, p.user_id, p.body, p.image_url, p.has_filter,
                       p.authenticity_score, p.created_at,
                       u.name AS author_name, u.username AS author_username, u.avatar_url AS author_avatar,
                       {$simExpr} AS sim,
                       COALESCE(rel.rel_score, 0) AS rel,
                       p.authenticity_score AS auth,
                       EXP(-EXTRACT(EPOCH FROM (now() - p.created_at)) / 3600.0 / :tau) AS recency,
                       (SELECT COUNT(*) FROM interactions ri
                         WHERE ri.post_id = p.id AND ri.type = 'reaction') AS reaction_count
                FROM posts p
                JOIN users u ON u.id = p.user_id
                LEFT JOIN ({$relSub}) rel ON rel.author_id = p.user_id
                WHERE p.user_id <> :uid_where
            ) s
            ORDER BY score DESC, s.created_at DESC
            LIMIT :limit OFFSET :offset
        SQL;

        $bindings = [
            'w_sim' => self::W_SIM, 'w_rel' => self::W_REL,
            'w_auth' => self::W_AUTH, 'w_time' => self::W_TIME,
            'tau' => self::TIME_TAU_HOURS,
            'rel_tau' => self::REL_TAU_HOURS, 'rel_norm' => self::REL_NORM,
            'uid_rel' => $user->id, 'uid_where' => $user->id,
            'limit' => $perPage, 'offset' => $offset,
        ];
        if ($interest !== null) {
            $bindings['interest'] = $interest;
        }

        $rows = DB::select($sql, $bindings);

        $total = (int) (DB::selectOne(
            'SELECT COUNT(*) AS c FROM posts WHERE user_id <> :uid',
            ['uid' => $user->id]
        )->c ?? 0);

        return new LengthAwarePaginator(
            array_map([$this, 'present'], $rows),
            $total,
            $perPage,
            $page,
            ['path' => LengthAwarePaginator::resolveCurrentPath()]
        );
    }

    /** Shape a raw row into the API/UI contract, exposing the score breakdown for transparency. */
    private function present(object $row): array
    {
        return [
            'id' => (int) $row->id,
            'body' => $row->body,
            'image_url' => $row->image_url,
            'has_filter' => (bool) $row->has_filter,
            'authenticity_score' => round((float) $row->authenticity_score, 4),
            'reaction_count' => (int) $row->reaction_count,
            'created_at' => $row->created_at,
            'author' => [
                'id' => (int) $row->user_id,
                'name' => $row->author_name,
                'username' => $row->author_username,
                'avatar_url' => $row->author_avatar,
            ],
            // Surfaced so the feed is explainable — handy for debugging & the RN UI.
            'ranking' => [
                'score' => round((float) $row->score, 4),
                'similarity' => round((float) $row->sim, 4),
                'relationship' => round((float) $row->rel, 4),
                'authenticity' => round((float) $row->auth, 4),
                'recency' => round((float) $row->recency, 4),
            ],
        ];
    }
}
