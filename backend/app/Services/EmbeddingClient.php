<?php

namespace App\Services;

use App\Support\HashedEmbedder;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * The one place the rest of the app asks "turn this text into a vector +
 * authenticity score". It hides whether that work happens in the Python service
 * or in the local PHP fallback, so callers never branch on it.
 *
 *   driver=http  -> calls the FastAPI embedding service (default in docker)
 *   driver=local -> uses HashedEmbedder in-process (default in tests/CI)
 *
 * If the HTTP call fails it degrades to local rather than failing the request,
 * and logs it — a single shaky embedding service shouldn't take down posting.
 */
class EmbeddingClient
{
    public function __construct(
        private readonly HashedEmbedder $local,
    ) {}

    /**
     * @return array{embedding: list<float>, authenticity_score: float, backend: string}
     */
    public function embed(string $text): array
    {
        if ($this->driver() === 'http') {
            try {
                $res = Http::timeout(5)
                    ->post(rtrim($this->url(), '/') . '/embed', ['text' => $text])
                    ->throw()
                    ->json();

                return [
                    'embedding' => $res['embedding'],
                    'authenticity_score' => (float) $res['authenticity_score'],
                    'backend' => $res['backend'] ?? 'remote',
                ];
            } catch (\Throwable $e) {
                Log::warning('Embedding service unavailable, falling back to local.', [
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return [
            'embedding' => $this->local->embed($text),
            'authenticity_score' => $this->local->authenticity($text),
            'backend' => 'local-hashed',
        ];
    }

    private function driver(): string
    {
        return config('services.embeddings.driver', 'http');
    }

    private function url(): string
    {
        return config('services.embeddings.url', 'http://embeddings:8001');
    }
}
