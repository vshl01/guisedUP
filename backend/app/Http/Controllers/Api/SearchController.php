<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\VectorSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SearchController extends Controller
{
    public function __construct(
        private readonly VectorSearch $search,
    ) {}

    /** GET /api/search?q=... — natural-language semantic search, top 10. */
    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'q' => ['required', 'string', 'max:500'],
        ]);

        return response()->json([
            'query' => $data['q'],
            'data' => $this->search->search($data['q'], limit: 10),
        ]);
    }
}
