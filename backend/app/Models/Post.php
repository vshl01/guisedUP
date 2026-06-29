<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Pgvector\Laravel\Vector;

#[Fillable([
    'user_id', 'body', 'image_url', 'has_filter',
    'text_authenticity', 'authenticity_score', 'embedding',
])]
class Post extends Model
{
    /** @use HasFactory<\Database\Factories\PostFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'has_filter' => 'boolean',
            'text_authenticity' => 'float',
            'authenticity_score' => 'float',
            'embedding' => Vector::class, // pgvector <-> PHP array
        ];
    }

    /** Canonical FK relationship (matches the user_id column / factory ->for()). */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Readable alias used throughout the domain ("the post's author"). */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function interactions(): HasMany
    {
        return $this->hasMany(Interaction::class);
    }
}
