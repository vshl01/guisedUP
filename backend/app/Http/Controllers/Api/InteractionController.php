<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Interaction;
use App\Models\Post;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class InteractionController extends Controller
{
    /**
     * POST /api/interactions — log a view / reply / reaction against a post.
     * This is what powers the relationship-depth signal in the feed.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'post_id' => ['required', 'integer', Rule::exists(Post::class, 'id')],
            'type' => ['required', Rule::in(Interaction::TYPES)],
        ]);

        $interaction = Interaction::create([
            'user_id' => $request->user()->id,
            'post_id' => $data['post_id'],
            'type' => $data['type'],
        ]);

        return response()->json([
            'interaction' => [
                'id' => $interaction->id,
                'post_id' => $interaction->post_id,
                'type' => $interaction->type,
                'created_at' => $interaction->created_at,
            ],
        ], 201);
    }
}
