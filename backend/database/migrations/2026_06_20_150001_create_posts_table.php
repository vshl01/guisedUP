<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('posts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('body');
            $table->string('image_url')->nullable();

            // Authenticity inputs/outputs. `has_filter` is a client-supplied flag
            // (was a filter/heavy edit applied to the image). `text_authenticity`
            // comes from the embedding service's NLP heuristic. `authenticity_score`
            // is the combined 0..1 value the feed actually ranks on.
            $table->boolean('has_filter')->default(false);
            $table->float('text_authenticity')->default(0.5);
            $table->float('authenticity_score')->default(0.5);

            $table->timestamps();

            $table->index('user_id');
            $table->index('created_at');           // time-decay scans
            $table->index('authenticity_score');   // authenticity ranking
        });

        // pgvector column + ANN index. Schema builder doesn't know the `vector`
        // type, so we add it raw. 384 dims = all-MiniLM-L6-v2 / hashed backend.
        DB::statement('ALTER TABLE posts ADD COLUMN embedding vector(384)');

        // HNSW index for fast approximate nearest-neighbour search (feed
        // similarity + /search). cosine ops because our vectors are L2-normalized.
        DB::statement('CREATE INDEX posts_embedding_hnsw ON posts USING hnsw (embedding vector_cosine_ops)');
    }

    public function down(): void
    {
        Schema::dropIfExists('posts');
    }
};
