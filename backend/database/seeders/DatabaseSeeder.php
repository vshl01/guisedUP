<?php

namespace Database\Seeders;

use App\Models\Interaction;
use App\Models\Post;
use App\Models\User;
use App\Services\EmbeddingClient;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Pgvector\Laravel\Vector;

class DatabaseSeeder extends Seeder
{
    /**
     * Seeds a small but *meaningful* world: 4 users, a mix of genuine vs
     * polished/promotional posts, a travel cluster (for the NL search demo),
     * and an interaction graph that gives Alex a clear "closest connection".
     *
     * Log in as alex@guisedup.test / password to see the personalized feed.
     */
    public function run(): void
    {
        // Idempotent: if the demo world already exists (e.g. `docker compose up`
        // re-run against a persisted volume), don't re-seed and crash on the
        // unique-email constraint — just no-op so the API still boots cleanly.
        if (User::where('email', 'alex@guisedup.test')->exists()) {
            $this->command?->info('Demo data already present — skipping seed.');
            return;
        }

        $embeddings = app(EmbeddingClient::class);

        // ---- Users (2+ required; we seed 4 to make ranking visible) ----------
        $alex = $this->user('Alex Rivera', 'alex', 'alex@guisedup.test');      // the viewer
        $sam = $this->user('Sam Okonkwo', 'sam', 'sam@guisedup.test');         // close friend
        $jordan = $this->user('Jordan Lee', 'jordan', 'jordan@guisedup.test'); // acquaintance
        $bot = $this->user('PromoDeals', 'promodeals', 'promo@guisedup.test'); // spammy account

        // ---- Posts -----------------------------------------------------------
        // Sam: genuine + travel (should rank high for Alex on relationship + auth).
        $this->post($embeddings, $sam,
            'spent last week backpacking through the mountains in nepal. got hilariously lost, '
            . 'a stranger shared his lunch with me, best travel memory in years');
        $this->post($embeddings, $sam,
            'honestly just tired today but my mom called and it made everything feel okay again');
        $this->post($embeddings, $sam,
            'funny story from our trip: we missed the last train and ended up sleeping in a tiny ramen shop');

        // Jordan: genuine but Alex barely interacts (lower relationship weight).
        $this->post($embeddings, $jordan,
            'tried making sourdough for the first time. it collapsed. ate it anyway. no regrets');
        $jordanTravel = $this->post($embeddings, $jordan,
            'a quiet weekend hiking near the coast, no signal, just waves and a thermos of coffee');

        // PromoDeals: low authenticity, should be buried regardless of recency.
        $this->post($embeddings, $bot,
            '🔥🔥 BUY NOW!!! 50% DISCOUNT on everything!! LINK IN BIO!! #sale #deal #promo #ad #giveaway',
            hasFilter: true);
        $this->post($embeddings, $bot,
            'CONGRATULATIONS you are todays WINNER!! click the link to claim your FREE crypto reward!!!',
            hasFilter: true);

        // ---- Interaction graph: Alex is genuinely close to Sam ---------------
        // Strong, recent interactions with Sam's posts -> high relationship depth.
        foreach (Post::where('user_id', $sam->id)->get() as $p) {
            $this->interact($alex, $p, 'view');
            $this->interact($alex, $p, 'reaction');
            $this->interact($alex, $p, 'reply');
        }
        // A single weak interaction with Jordan -> low relationship depth.
        $this->interact($alex, $jordanTravel, 'view');

        // Background noise so the D1/D3/D4 SQL queries have data to chew on.
        Post::factory(8)->for($jordan)->create();
        Interaction::factory(40)
            ->recycle([$sam, $jordan, $bot])
            ->recycle(Post::all())
            ->create();

        $this->command?->info('Seeded users: alex / sam / jordan / promodeals (password: "password")');
    }

    private function user(string $name, string $username, string $email): User
    {
        return User::create([
            'name' => $name,
            'username' => $username,
            'email' => $email,
            'password' => Hash::make('password'),
        ]);
    }

    private function post(EmbeddingClient $embeddings, User $author, string $body, bool $hasFilter = false): Post
    {
        $res = $embeddings->embed($body);
        $textAuth = $res['authenticity_score'];

        return Post::create([
            'user_id' => $author->id,
            'body' => $body,
            'has_filter' => $hasFilter,
            'text_authenticity' => $textAuth,
            'authenticity_score' => round($textAuth * ($hasFilter ? 0.8 : 1.0), 4),
            'embedding' => new Vector($res['embedding']),
        ]);
    }

    private function interact(User $user, Post $post, string $type): void
    {
        Interaction::create(['user_id' => $user->id, 'post_id' => $post->id, 'type' => $type]);
    }
}
