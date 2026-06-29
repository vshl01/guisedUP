<?php

namespace Tests\Feature;

use App\Models\Interaction;
use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SearchAndInteractionTest extends TestCase
{
    use RefreshDatabase;

    public function test_natural_language_search_returns_semantically_relevant_posts(): void
    {
        $author = User::factory()->create();

        $travel = Post::factory()->for($author)->withText(
            'funny travel story from my trip to japan, we got lost and laughed all night'
        )->create();
        Post::factory()->for($author)->withText(
            'quarterly accounting spreadsheet formulas and tax deadlines'
        )->create();

        Sanctum::actingAs(User::factory()->create());
        $data = $this->getJson('/api/search?q=' . urlencode('funny travel stories'))
            ->assertOk()
            ->json('data');

        $this->assertNotEmpty($data);
        // The travel post must rank above the accounting post for a travel query.
        $this->assertSame($travel->id, $data[0]['id']);
        $this->assertArrayHasKey('similarity', $data[0]);
    }

    public function test_search_requires_a_query(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/search')->assertStatus(422)->assertJsonValidationErrors('q');
    }

    public function test_logging_an_interaction_persists_it(): void
    {
        $user = User::factory()->create();
        $post = Post::factory()->create();

        Sanctum::actingAs($user);
        $this->postJson('/api/interactions', ['post_id' => $post->id, 'type' => 'reaction'])
            ->assertCreated()
            ->assertJsonPath('interaction.type', 'reaction');

        $this->assertDatabaseHas('interactions', [
            'user_id' => $user->id, 'post_id' => $post->id, 'type' => 'reaction',
        ]);
    }

    public function test_interaction_type_must_be_valid(): void
    {
        $user = User::factory()->create();
        $post = Post::factory()->create();

        Sanctum::actingAs($user);
        $this->postJson('/api/interactions', ['post_id' => $post->id, 'type' => 'like'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('type');
    }
}
