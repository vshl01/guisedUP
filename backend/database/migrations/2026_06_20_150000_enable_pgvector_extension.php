<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // pgvector ships in the pgvector/pgvector Postgres image. This makes the
        // SAME database both our SQL store and our vector DB — one source of
        // truth, transactional writes, no second system to keep in sync.
        DB::statement('CREATE EXTENSION IF NOT EXISTS vector');
    }

    public function down(): void
    {
        DB::statement('DROP EXTENSION IF EXISTS vector');
    }
};
