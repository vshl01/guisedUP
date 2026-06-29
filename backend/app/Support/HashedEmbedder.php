<?php

namespace App\Support;

/**
 * Pure-PHP port of the embedding service's deterministic "hashed" backend.
 *
 * Why duplicate it here? So the Laravel API has a zero-dependency fallback when
 * the Python service is unreachable, and so the test suite runs fully offline
 * (no Docker network) while still exercising real vector math. Within a single
 * environment, posts and queries are always embedded by the *same* source, so
 * the vector space is consistent and similarity is meaningful.
 *
 * Parity with the Python service's numbers is NOT required (the brief allows any
 * backend) — only internal consistency is.
 */
class HashedEmbedder
{
    public const DIM = 384;

    private const PROMO_WORDS = [
        'buy', 'sale', 'discount', 'promo', 'giveaway', 'free', 'deal', 'offer',
        'subscribe', 'click', 'link', 'bio', 'dm', 'follow', 'followback', 'f4f',
        'sponsored', 'ad', 'affiliate', 'shop', 'code', 'coupon', 'earn', 'crypto',
        'investment', 'guaranteed', 'winner', 'congratulations', 'limited',
    ];

    /** @return list<float> L2-normalized 384-d vector. */
    public function embed(string $text): array
    {
        $vec = array_fill(0, self::DIM, 0.0);
        $tokens = $this->tokenize($text);
        if (empty($tokens)) {
            return $vec;
        }

        $grams = $tokens;
        for ($i = 0; $i < count($tokens) - 1; $i++) {
            $grams[] = $tokens[$i] . '_' . $tokens[$i + 1]; // bigrams
        }

        foreach ($grams as $gram) {
            $hex = hash('sha256', $gram);
            $idx = hexdec(substr($hex, 0, 8)) % self::DIM;
            $sign = (hexdec(substr($hex, 8, 8)) & 1) ? 1.0 : -1.0;
            $vec[$idx] += $sign;
        }

        $norm = sqrt(array_sum(array_map(fn ($v) => $v * $v, $vec)));
        if ($norm > 0) {
            $vec = array_map(fn ($v) => $v / $norm, $vec);
        }

        return $vec;
    }

    /** Text genuineness 0..1 (higher = more authentic). Mirrors the Python heuristic. */
    public function authenticity(string $text): float
    {
        if (trim($text) === '') {
            return 0.5;
        }

        $length = mb_strlen($text);
        $tokens = $this->tokenize($text);
        $wordCount = max(count($tokens), 1);

        $hashtags = substr_count($text, '#');
        $urls = preg_match_all('/https?:\/\/|www\./', $text);
        $exclaims = substr_count($text, '!');
        $emojis = preg_match_all('/[\x{1F000}-\x{1FAFF}\x{2600}-\x{27BF}]/u', $text);
        preg_match_all('/\p{L}/u', $text, $letters);
        $letters = $letters[0];
        $caps = 0;
        foreach ($letters as $c) {
            if (mb_strtoupper($c) === $c && mb_strtolower($c) !== $c) {
                $caps++;
            }
        }
        $capsRatio = count($letters) ? $caps / count($letters) : 0.0;
        $promoHits = count(array_intersect($tokens, self::PROMO_WORDS));

        $penalty = 0.0;
        $penalty += min($hashtags / $wordCount, 0.5) * 0.6;
        $penalty += min($urls, 3) * 0.12;
        $penalty += min($exclaims / max($length / 40, 1), 1.0) * 0.15;
        $penalty += min($emojis / $wordCount, 0.5) * 0.4;
        $penalty += max($capsRatio - 0.3, 0) * 0.6;
        $penalty += min($promoHits / $wordCount, 0.5) * 1.0;

        return round(max(0.0, min(1.0, 1.0 - $penalty)), 4);
    }

    /** @return list<string> */
    private function tokenize(string $text): array
    {
        preg_match_all("/[a-z0-9']+/", mb_strtolower($text), $m);
        return $m[0];
    }
}
