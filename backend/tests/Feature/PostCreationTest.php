<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PostCreationTest extends TestCase
{
    use RefreshDatabase;

    public function test_creating_a_post_auto_generates_an_embedding_and_authenticity_score(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $response = $this->postJson('/api/posts', [
            'body' => 'honestly just a quiet morning with coffee and my dog, nothing fancy',
        ]);

        $response->assertCreated()
            ->assertJsonPath('post.embedding_backend', 'local-hashed');

        $post = Post::firstOrFail();
        $this->assertNotNull($post->embedding, 'embedding should be stored');
        $this->assertCount(384, $post->embedding->toArray());
        $this->assertGreaterThan(0.7, $post->authenticity_score, 'genuine text should score high');
    }

    public function test_promotional_text_gets_a_low_authenticity_score(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/posts', [
            'body' => '🔥 BUY NOW!!! 50% DISCOUNT!! LINK IN BIO #sale #promo #ad #deal',
            'has_filter' => true,
        ])->assertCreated();

        $this->assertLessThan(0.4, Post::firstOrFail()->authenticity_score);
    }

    public function test_creating_a_post_requires_authentication(): void
    {
        $this->postJson('/api/posts', ['body' => 'hello'])->assertUnauthorized();
    }

    public function test_body_is_required(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/posts', [])->assertStatus(422)->assertJsonValidationErrors('body');
    }
}
