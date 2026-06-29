<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UserPostsTest extends TestCase
{
    use RefreshDatabase;

    public function test_returns_a_users_own_posts_newest_first(): void
    {
        $author = User::factory()->create();
        $other = User::factory()->create();

        $older = Post::factory()->for($author)->withText('first post')->create([
            'created_at' => now()->subDay(),
        ]);
        $newer = Post::factory()->for($author)->withText('second post')->create([
            'created_at' => now(),
        ]);
        // A different user's post must NOT appear in this author's list.
        Post::factory()->for($other)->withText('someone elses post')->create();

        Sanctum::actingAs(User::factory()->create());
        $data = $this->getJson("/api/users/{$author->id}/posts")
            ->assertOk()
            ->json('data');

        $this->assertCount(2, $data);
        $this->assertSame($newer->id, $data[0]['id']); // newest first
        $this->assertSame($older->id, $data[1]['id']);
        $this->assertSame($author->id, $data[0]['author']['id']);
    }

    public function test_includes_image_url_and_reaction_count(): void
    {
        $author = User::factory()->create();
        $post = Post::factory()->for($author)->withText('a post with a photo')->create([
            'image_url' => 'https://example.com/photo.jpg',
        ]);

        Sanctum::actingAs(User::factory()->create());
        $row = $this->getJson("/api/users/{$author->id}/posts")
            ->assertOk()
            ->json('data.0');

        $this->assertSame('https://example.com/photo.jpg', $row['image_url']);
        $this->assertArrayHasKey('reaction_count', $row);
    }

    public function test_requires_authentication(): void
    {
        $author = User::factory()->create();
        $this->getJson("/api/users/{$author->id}/posts")->assertUnauthorized();
    }
}
