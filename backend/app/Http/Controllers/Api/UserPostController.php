<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Post;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserPostController extends Controller
{
    /**
     * GET /api/users/{user}/posts — a single user's own posts, newest first,
     * paginated (20/page). Powers the "Posts" list on a profile (yours or
     * anyone you tapped in the feed). Unlike the feed, this is NOT ranked and
     * deliberately includes the user's own posts.
     */
    public function index(User $user, Request $request): JsonResponse
    {
        $page = max(1, (int) $request->query('page', 1));

        $posts = Post::query()
            ->where('user_id', $user->id)
            ->withCount(['interactions as reaction_count' => fn ($q) => $q->where('type', 'reaction')])
            ->orderByDesc('created_at')
            ->paginate(perPage: 20, page: $page);

        return response()->json([
            'data' => array_map(fn (Post $p) => [
                'id' => $p->id,
                'body' => $p->body,
                'image_url' => $p->image_url,
                'has_filter' => (bool) $p->has_filter,
                'authenticity_score' => round((float) $p->authenticity_score, 4),
                'reaction_count' => (int) $p->reaction_count,
                'created_at' => $p->created_at,
                'author' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'username' => $user->username,
                    'avatar_url' => $user->avatar_url,
                ],
            ], $posts->items()),
            'pagination' => [
                'current_page' => $posts->currentPage(),
                'per_page' => $posts->perPage(),
                'total' => $posts->total(),
                'last_page' => $posts->lastPage(),
                'has_more' => $posts->hasMorePages(),
            ],
        ]);
    }
}
