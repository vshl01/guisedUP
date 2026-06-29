import React, {useCallback, useRef, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {api} from '../api/client';
import {colors, spacing, type} from '../theme';
import {useFeed} from '../hooks/useFeed';
import {PostCard} from '../components/PostCard';
import {SearchBar} from '../components/SearchBar';
import {StateView} from '../components/StateView';
import type {Post} from '../api/types';

export function FeedScreen() {
  const feed = useFeed();

  // Search overlays the feed: empty query -> feed; otherwise -> results.
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Post[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setResults(null);
      setSearchError(null);
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const res = await api.search(trimmed);
      setResults(res.data);
    } catch (e) {
      setSearchError(e instanceof Error ? e.message : 'Search failed.');
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  const onChangeQuery = useCallback(
    (text: string) => {
      setQuery(text);
      if (debounce.current) {
        clearTimeout(debounce.current);
      }
      if (!text.trim()) {
        setResults(null);
        return;
      }
      debounce.current = setTimeout(() => runSearch(text), 350);
    },
    [runSearch],
  );

  const clearSearch = useCallback(() => {
    setQuery('');
    setResults(null);
    setSearchError(null);
  }, []);

  const renderItem = useCallback(
    ({item}: {item: Post}) => <PostCard post={item} onReact={feed.react} />,
    [feed.react],
  );

  const isSearchMode = results !== null || searching;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bg} />
      <View style={styles.header}>
        <Text style={styles.brand}>
          Guised<Text style={styles.brandAccent}> Up</Text>
        </Text>
        <Text style={styles.tagline}>Real connections, not highlight reels</Text>
      </View>

      <SearchBar
        value={query}
        onChangeText={onChangeQuery}
        onSubmit={() => runSearch(query)}
        onClear={clearSearch}
        searching={searching}
      />

      {renderBody()}
    </SafeAreaView>
  );

  function renderBody() {
    // ---- Search mode -------------------------------------------------------
    if (isSearchMode) {
      if (searching && !results) {
        return <StateView loading title="Searching…" subtitle="Finding semantically similar posts" />;
      }
      if (searchError) {
        return (
          <StateView
            emoji="⚠️"
            title="Search failed"
            subtitle={searchError}
            actionLabel="Try again"
            onAction={() => runSearch(query)}
          />
        );
      }
      if (results && results.length === 0) {
        return (
          <StateView
            emoji="🔍"
            title="Nothing matched"
            subtitle={`No posts felt relevant to “${query.trim()}”. Try different words.`}
          />
        );
      }
      return (
        <FlatList
          data={results ?? []}
          keyExtractor={p => `s-${p.id}`}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <Text style={styles.resultsLabel}>
              {results?.length} result{results?.length === 1 ? '' : 's'} for “{query.trim()}”
            </Text>
          }
          keyboardShouldPersistTaps="handled"
        />
      );
    }

    // ---- Feed mode ---------------------------------------------------------
    if (feed.status === 'loading') {
      return <StateView loading title="Loading your feed…" />;
    }
    if (feed.status === 'error') {
      return (
        <StateView
          emoji="📡"
          title="Couldn’t load your feed"
          subtitle={feed.error ?? 'Please check your connection.'}
          actionLabel="Retry"
          onAction={feed.retry}
        />
      );
    }
    if (feed.posts.length === 0) {
      return (
        <StateView
          emoji="🌱"
          title="Your feed is quiet"
          subtitle="Follow and genuinely interact with people to grow your Real Connections feed."
        />
      );
    }

    return (
      <FlatList
        data={feed.posts}
        keyExtractor={p => `f-${p.id}`}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onEndReached={feed.loadMore}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={feed.refreshing}
            onRefresh={feed.refresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        ListFooterComponent={
          feed.loadingMore ? (
            <ActivityIndicator style={styles.footer} color={colors.muted} />
          ) : !feed.hasMore ? (
            <Text style={styles.endNote}>You’re all caught up ✦</Text>
          ) : null
        }
      />
    );
  }
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.bg},
  header: {paddingHorizontal: spacing(4), paddingTop: spacing(2), paddingBottom: spacing(3)},
  brand: {...type.display, color: colors.ink},
  brandAccent: {color: colors.accent},
  tagline: {...type.meta, color: colors.muted, marginTop: 2},
  listContent: {paddingTop: spacing(1), paddingBottom: spacing(10)},
  resultsLabel: {
    ...type.meta,
    color: colors.muted,
    paddingHorizontal: spacing(4),
    paddingBottom: spacing(3),
  },
  footer: {paddingVertical: spacing(6)},
  endNote: {
    ...type.meta,
    color: colors.faint,
    textAlign: 'center',
    paddingVertical: spacing(8),
  },
});
