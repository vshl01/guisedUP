<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Post;
use App\Services\EmbeddingClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Pgvector\Laravel\Vector;

class PostController extends Controller
{
    public function __construct(
        private readonly EmbeddingClient $embeddings,
    ) {}

    /**
     * POST /api/posts — create a post and auto-generate its vector embedding.
     *
     * Authenticity = text genuineness (from the embedding service's NLP) lightly
     * penalized if the image was filtered, matching the brief's "fewer filters,
     * less-polished images" signal.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'body' => ['required', 'string', 'max:5000'],
            'image_url' => ['nullable', 'url', 'max:2048'],
            'has_filter' => ['sometimes', 'boolean'],
        ]);

        $result = $this->embeddings->embed($data['body']);

        $hasFilter = (bool) ($data['has_filter'] ?? false);
        $textAuth = $result['authenticity_score'];
        // A filtered/over-edited image dampens authenticity by 20%.
        $authenticity = round($textAuth * ($hasFilter ? 0.8 : 1.0), 4);

        $post = Post::create([
            'user_id' => $request->user()->id,
            'body' => $data['body'],
            'image_url' => $data['image_url'] ?? null,
            'has_filter' => $hasFilter,
            'text_authenticity' => $textAuth,
            'authenticity_score' => $authenticity,
            'embedding' => new Vector($result['embedding']),
        ]);

        return response()->json([
            'post' => [
                'id' => $post->id,
                'body' => $post->body,
                'image_url' => $post->image_url,
                'has_filter' => $post->has_filter,
                'authenticity_score' => $post->authenticity_score,
                'created_at' => $post->created_at,
                'embedding_backend' => $result['backend'],
            ],
        ], 201);
    }
}
