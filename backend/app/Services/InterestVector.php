<?php

namespace App\Services;

use App\Models\User;
use App\Support\HashedEmbedder;
use Illuminate\Support\Facades\DB;

/**
 * Builds a viewer's "interest vector": a recency- and type-weighted average of
 * the embeddings of posts they've genuinely interacted with. This is the query
 * vector the feed's semantic-similarity signal compares every candidate against.
 *
 * Returns a pgvector text literal ('[0.1,0.2,...]') ready to bind, or null when
 * the user has no interactions yet (cold start) so the ranker can neutralize the
 * similarity term instead of comparing against noise.
 */
class InterestVector
{
    private const LOOKBACK = 100; // most recent N interactions feeding the profile

    public function for(User $user): ?string
    {
        $rows = DB::select(<<<SQL
            SELECT p.embedding::text AS embedding, i.type, i.created_at
            FROM interactions i
            JOIN posts p ON p.id = i.post_id
            WHERE i.user_id = :uid AND p.embedding IS NOT NULL
            ORDER BY i.created_at DESC
            LIMIT :lim
        SQL, ['uid' => $user->id, 'lim' => self::LOOKBACK]);

        if (empty($rows)) {
            return null;
        }

        $dim = HashedEmbedder::DIM;
        $acc = array_fill(0, $dim, 0.0);
        $totalWeight = 0.0;

        foreach ($rows as $row) {
            $vec = $this->parse($row->embedding);
            if (count($vec) !== $dim) {
                continue;
            }
            $weight = $this->typeWeight($row->type);
            for ($i = 0; $i < $dim; $i++) {
                $acc[$i] += $vec[$i] * $weight;
            }
            $totalWeight += $weight;
        }

        if ($totalWeight <= 0) {
            return null;
        }

        // Mean, then L2-normalize so cosine distance behaves.
        $acc = array_map(fn ($v) => $v / $totalWeight, $acc);
        $norm = sqrt(array_sum(array_map(fn ($v) => $v * $v, $acc)));
        if ($norm > 0) {
            $acc = array_map(fn ($v) => $v / $norm, $acc);
        }

        return '[' . implode(',', $acc) . ']';
    }

    private function typeWeight(string $type): float
    {
        return match ($type) {
            'reply' => 4.0,     // genuine conversation = strongest signal of interest
            'reaction' => 3.0,
            default => 1.0,     // a view is weak interest
        };
    }

    /** @return list<float> */
    private function parse(string $literal): array
    {
        $inner = trim($literal, "[] \t\n\r");
        if ($inner === '') {
            return [];
        }
        return array_map('floatval', explode(',', $inner));
    }
}
