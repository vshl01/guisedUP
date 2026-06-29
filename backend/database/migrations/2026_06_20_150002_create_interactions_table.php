<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('interactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();   // who interacted
            $table->foreignId('post_id')->constrained()->cascadeOnDelete();   // with which post
            $table->enum('type', ['view', 'reply', 'reaction']);
            $table->timestamps();

            // Relationship-depth aggregation: "all my interactions, grouped by author".
            $table->index(['user_id', 'created_at']);
            // Per-post analytics (D1/D3 SQL queries, reaction lookups).
            $table->index(['post_id', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('interactions');
    }
};
