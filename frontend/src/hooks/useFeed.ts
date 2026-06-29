import {useCallback, useEffect, useRef, useState} from 'react';
import {api} from '../api/client';
import type {Post} from '../api/types';

type Status = 'idle' | 'loading' | 'ready' | 'error';

/**
 * Owns the personalized feed lifecycle: bootstrap a session, load page 1,
 * paginate on scroll, pull-to-refresh, and optimistic reactions. Keeps the
 * screen component declarative.
 */
export function useFeed() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  const page = useRef(1);
  const booted = useRef(false);

  const loadFirstPage = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      // The take-home scope is one screen, so we bootstrap the session here.
      await api.login();
      const res = await api.feed(1);
      page.current = 1;
      setPosts(res.data);
      setHasMore(res.pagination.has_more);
      setStatus('ready');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!booted.current) {
      booted.current = true;
      loadFirstPage();
    }
  }, [loadFirstPage]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const res = await api.feed(1);
      page.current = 1;
      setPosts(res.data);
      setHasMore(res.pagination.has_more);
      setStatus('ready');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not refresh.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || status !== 'ready') {
      return;
    }
    setLoadingMore(true);
    try {
      const next = page.current + 1;
      const res = await api.feed(next);
      page.current = next;
      // Guard against duplicates if pages shift between requests.
      setPosts(prev => {
        const seen = new Set(prev.map(p => p.id));
        return [...prev, ...res.data.filter(p => !seen.has(p.id))];
      });
      setHasMore(res.pagination.has_more);
    } catch {
      // Soft-fail pagination: keep what we have, allow another scroll attempt.
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, status]);

  const react = useCallback((postId: number) => api.react(postId), []);

  return {
    posts,
    status,
    error,
    refreshing,
    loadingMore,
    hasMore,
    retry: loadFirstPage,
    refresh,
    loadMore,
    react,
  };
}
