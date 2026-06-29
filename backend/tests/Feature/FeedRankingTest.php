<?php

namespace Tests\Feature;

use App\Models\Interaction;
use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FeedRankingTest extends TestCase
{
    use RefreshDatabase;

    public function test_genuine_post_from_a_close_connection_outranks_promotional_spam(): void
    {
        $alex = User::factory()->create();
        $sam = User::factory()->create();   // Alex's close connection
        $bot = User::factory()->create();   // a spam account Alex ignores

        $samPost = Post::factory()->for($sam)->withText(
            'honestly just a real little story about my morning, nothing polished here'
        )->create();

        Post::factory()->for($bot)->withText(
            '🔥 BUY NOW!!! 50% OFF!! LINK IN BIO #sale #promo #ad #deal #giveaway', true
        )->create();

        // Alex genuinely engages with Sam (relationship depth) -> strong signal.
        Interaction::factory()->create(['user_id' => $alex->id, 'post_id' => $samPost->id, 'type' => 'reaction']);
        Interaction::factory()->create(['user_id' => $alex->id, 'post_id' => $samPost->id, 'type' => 'reply']);

        Sanctum::actingAs($alex);
        $data = $this->getJson('/api/feed')->assertOk()->json('data');

        $this->assertSame($samPost->id, $data[0]['id'], 'close + authentic post should rank first');
        // Sam's authentic post should beat the bot's spam on the blended score.
        $this->assertGreaterThan($data[count($data) - 1]['ranking']['score'], $data[0]['ranking']['score']);
    }

    public function test_feed_excludes_the_viewers_own_posts(): void
    {
        $alex = User::factory()->create();
        Post::factory(3)->for($alex)->create();
        $othersPost = Post::factory()->create();

        Sanctum::actingAs($alex);
        $ids = collect($this->getJson('/api/feed')->assertOk()->json('data'))->pluck('id');

        $this->assertTrue($ids->contains($othersPost->id));
        $this->assertFalse($ids->contains(fn ($id) => Post::find($id)?->user_id === $alex->id));
    }

    public function test_feed_is_paginated_at_20_per_page(): void
    {
        $alex = User::factory()->create();
        Post::factory(25)->create(); // authored by random other users

        Sanctum::actingAs($alex);
        $response = $this->getJson('/api/feed')->assertOk();

        $response->assertJsonCount(20, 'data')
            ->assertJsonPath('pagination.per_page', 20)
            ->assertJsonPath('pagination.total', 25)
            ->assertJsonPath('pagination.has_more', true);

        $this->getJson('/api/feed?page=2')->assertOk()->assertJsonCount(5, 'data');
    }

    public function test_feed_requires_authentication(): void
    {
        $this->getJson('/api/feed')->assertUnauthorized();
    }
}
