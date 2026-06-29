export interface Author {
  id: number;
  name: string;
  username: string | null;
  avatar_url: string | null;
}

/** The authenticated user, as returned by GET /api/me. */
export interface Me {
  id: number;
  name: string;
  username: string | null;
  avatar_url: string | null;
  email: string;
}

export interface RankingBreakdown {
  score: number;
  similarity: number;
  relationship: number;
  authenticity: number;
  recency: number;
}

export interface Post {
  id: number;
  body: string;
  image_url: string | null;
  has_filter: boolean;
  authenticity_score: number;
  reaction_count: number;
  created_at: string;
  author: Author;
  ranking?: RankingBreakdown; // present in feed, absent in search
  similarity?: number; // present in search results
}

export interface Pagination {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  has_more: boolean;
}

export interface FeedResponse {
  data: Post[];
  pagination: Pagination;
}

export interface SearchResponse {
  query: string;
  data: Post[];
}
