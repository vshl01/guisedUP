<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\FeedRanker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FeedController extends Controller
{
    public function __construct(
        private readonly FeedRanker $ranker,
    ) {}

    /** GET /api/feed — personalized "Real Connections" feed, 20 per page. */
    public function index(Request $request): JsonResponse
    {
        $page = max(1, (int) $request->query('page', 1));
        $feed = $this->ranker->paginate($request->user(), perPage: 20, page: $page);

        return response()->json([
            'data' => $feed->items(),
            'pagination' => [
                'current_page' => $feed->currentPage(),
                'per_page' => $feed->perPage(),
                'total' => $feed->total(),
                'last_page' => $feed->lastPage(),
                'has_more' => $feed->hasMorePages(),
            ],
        ]);
    }
}
