import {Platform} from 'react-native';
import type {FeedResponse, SearchResponse} from './types';

/**
 * Thin API client for the Guised Up backend.
 *
 * Base URL note: the iOS simulator can reach the host via localhost, but the
 * Android emulator must use the 10.0.2.2 alias. Override with API_BASE_URL if
 * you run on a physical device (point it at your machine's LAN IP).
 */
// ⬇️ DEPLOY: set this to your live HTTPS API once the backend is on Render
// (e.g. 'https://guisedup-api.onrender.com'). Leave empty to use the local
// emulator URLs below during development.
const PRODUCTION_API_URL = '';

const LOCAL_BASE =
  Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';

const DEFAULT_BASE = PRODUCTION_API_URL || LOCAL_BASE;

export let API_BASE_URL = DEFAULT_BASE;

/** Point the app at a different backend (e.g. your LAN IP for a physical device). */
export const setApiBaseUrl = (url: string) => {
  API_BASE_URL = url.replace(/\/$/, '');
};

let authToken: string | null = null;
export const setAuthToken = (token: string | null) => {
  authToken = token;
};

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    // Network-level failure (server down, no connectivity).
    throw new ApiError(0, 'Cannot reach the server. Is the backend running?');
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body?.message ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  /**
   * Logs in with seeded credentials to obtain a Sanctum token. A real app would
   * have an auth flow; the take-home scope is a single Feed screen, so we bootstrap
   * the session here. Defaults to the seeded "alex" user.
   */
  async login(email = 'alex@guisedup.test', password = 'password') {
    const res = await request<{token: string}>('/api/login', {
      method: 'POST',
      body: JSON.stringify({email, password}),
    });
    setAuthToken(res.token);
    return res.token;
  },

  feed(page: number) {
    return request<FeedResponse>(`/api/feed?page=${page}`);
  },

  search(query: string) {
    return request<SearchResponse>(`/api/search?q=${encodeURIComponent(query)}`);
  },

  react(postId: number) {
    return request<void>(`/api/interactions`, {
      method: 'POST',
      body: JSON.stringify({post_id: postId, type: 'reaction'}),
    });
  },

  view(postId: number) {
    return request<void>(`/api/interactions`, {
      method: 'POST',
      body: JSON.stringify({post_id: postId, type: 'view'}),
    });
  },
};

export {ApiError};
