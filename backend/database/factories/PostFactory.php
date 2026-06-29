<?php

namespace Database\Factories;

use App\Models\Post;
use App\Models\User;
use App\Support\HashedEmbedder;
use Illuminate\Database\Eloquent\Factories\Factory;
use Pgvector\Laravel\Vector;

/**
 * @extends Factory<Post>
 */
class PostFactory extends Factory
{
    public function definition(): array
    {
        $body = fake()->sentence(12);
        $embedder = new HashedEmbedder();
        $hasFilter = fake()->boolean(20);
        $textAuth = $embedder->authenticity($body);

        return [
            'user_id' => User::factory(),
            'body' => $body,
            'image_url' => fake()->boolean(40) ? fake()->imageUrl() : null,
            'has_filter' => $hasFilter,
            'text_authenticity' => $textAuth,
            'authenticity_score' => round($textAuth * ($hasFilter ? 0.8 : 1.0), 4),
            'embedding' => new Vector($embedder->embed($body)),
        ];
    }

    /** A post whose embedding/authenticity reflect a specific piece of text. */
    public function withText(string $body, bool $hasFilter = false): static
    {
        $embedder = new HashedEmbedder();
        $textAuth = $embedder->authenticity($body);

        return $this->state(fn () => [
            'body' => $body,
            'has_filter' => $hasFilter,
            'text_authenticity' => $textAuth,
            'authenticity_score' => round($textAuth * ($hasFilter ? 0.8 : 1.0), 4),
            'embedding' => new Vector($embedder->embed($body)),
        ]);
    }
}
