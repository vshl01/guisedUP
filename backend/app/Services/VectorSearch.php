<?php

namespace App\Services;

/**
 * Natural-language semantic search over posts.
 *
 * "funny travel stories from last week" doesn't keyword-match — we embed the
 * query with the SAME backend used for posts, then ask pgvector for the nearest
 * neighbours by cosine distance (HNSW index). Pure semantic retrieval.
 */

use Illuminate\Support\Facades\DB;

class VectorSearch
{
    public function __construct(
        private readonly EmbeddingClient $embeddings,
    ) {}

    /** @return array<int, array<string, mixed>> top-K semantically relevant posts */
    public function search(string $query, int $limit = 10): array
    {
        $query = trim($query);
        if ($query === '') {
            return [];
        }

        $vector = '[' . implode(',', $this->embeddings->embed($query)['embedding']) . ']';

        $rows = DB::select(<<<SQL
            SELECT p.id, p.body, p.image_url, p.has_filter, p.authenticity_score, p.created_at,
                   u.id AS author_id, u.name AS author_name,
                   u.username AS author_username, u.avatar_url AS author_avatar,
                   1 - (p.embedding <=> CAST(:q AS vector)) AS similarity,
                   (SELECT COUNT(*) FROM interactions ri
                     WHERE ri.post_id = p.id AND ri.type = 'reaction') AS reaction_count
            FROM posts p
            JOIN users u ON u.id = p.user_id
            WHERE p.embedding IS NOT NULL
            ORDER BY p.embedding <=> CAST(:q2 AS vector) ASC
            LIMIT :lim
        SQL, ['q' => $vector, 'q2' => $vector, 'lim' => $limit]);

        return array_map(fn ($row) => [
            'id' => (int) $row->id,
            'body' => $row->body,
            'image_url' => $row->image_url,
            'has_filter' => (bool) $row->has_filter,
            'authenticity_score' => round((float) $row->authenticity_score, 4),
            'reaction_count' => (int) $row->reaction_count,
            'created_at' => $row->created_at,
            'similarity' => round((float) $row->similarity, 4),
            'author' => [
                'id' => (int) $row->author_id,
                'name' => $row->author_name,
                'username' => $row->author_username,
                'avatar_url' => $row->author_avatar,
            ],
        ], $rows);
    }
}
