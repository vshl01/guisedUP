import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Pressable,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  View,
  type ViewToken,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {api} from '../api/client';
import {colors, radius, shadow, spacing, type} from '../theme';
import {useFeed} from '../hooks/useFeed';
import {PostCard} from '../components/PostCard';
import {SearchBar} from '../components/SearchBar';
import {StateView} from '../components/StateView';
import {FeedSkeleton} from '../components/Skeleton';
import {Composer} from '../components/Composer';
import {Toast} from '../components/Toast';
import {Avatar} from '../components/Avatar';
import {ProfileScreen} from './ProfileScreen';
import type {Author, Me, Post} from '../api/types';

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<Post>);

export function FeedScreen() {
  const feed = useFeed();

  // Search overlays the feed: empty query -> feed; otherwise -> results.
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Post[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Scroll position drives the collapsing header.
  const scrollY = useRef(new Animated.Value(0)).current;
  // Crossfade body between feed and search modes.
  const bodyFade = useRef(new Animated.Value(1)).current;

  // Posts we've already logged a "view" for this session (feeds relationship depth).
  const viewedRef = useRef<Set<number>>(new Set());

  // Current user (for the header avatar) + whichever profile is open (yours or
  // another person's, tapped from a post).
  const [me, setMe] = useState<Me | null>(null);
  const [profileView, setProfileView] = useState<{
    profile: Me | Author | null;
    isSelf: boolean;
  } | null>(null);
  useEffect(() => {
    if (feed.status === 'ready' && !me) {
      api.me().then(res => setMe(res.user)).catch(() => {});
    }
  }, [feed.status, me]);

  const openAuthorProfile = useCallback((author: Author) => {
    setProfileView({profile: author, isSelf: false});
  }, []);

  // Confirmation toast after composing a post.
  const [toast, setToast] = useState<string | null>(null);
  const handlePosted = useCallback(() => {
    // Your own posts don't appear in your "Real Connections" feed by design,
    // so confirm success explicitly, then refresh so any new connection content shows.
    setToast('Posted — it’ll show in your connections’ feeds');
    feed.refresh();
  }, [feed]);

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

  const fadeBody = useCallback(() => {
    bodyFade.setValue(0);
    Animated.timing(bodyFade, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [bodyFade]);

  const onChangeQuery = useCallback(
    (text: string) => {
      setQuery(text);
      if (debounce.current) {
        clearTimeout(debounce.current);
      }
      if (!text.trim()) {
        setResults(null);
        fadeBody();
        return;
      }
      debounce.current = setTimeout(() => runSearch(text), 350);
    },
    [runSearch, fadeBody],
  );

  const clearSearch = useCallback(() => {
    setQuery('');
    setResults(null);
    setSearchError(null);
    fadeBody();
  }, [fadeBody]);

  // Fade the body in whenever we flip into/out of search results.
  const isSearchMode = results !== null || searching;
  useEffect(() => {
    fadeBody();
  }, [isSearchMode, fadeBody]);

  const renderItem = useCallback(
    ({item, index}: {item: Post; index: number}) => (
      <PostCard
        post={item}
        index={index}
        onReact={feed.react}
        onOpenProfile={openAuthorProfile}
      />
    ),
    [feed.react, openAuthorProfile],
  );

  // Log a "view" the first time each post becomes meaningfully visible.
  const onViewableItemsChanged = useRef(
    ({viewableItems}: {viewableItems: ViewToken[]}) => {
      viewableItems.forEach(({item}) => {
        const post = item as Post;
        if (post && !viewedRef.current.has(post.id)) {
          viewedRef.current.add(post.id);
          // Fire-and-forget; a missed view shouldn't disrupt the UI.
          api.view(post.id).catch(() => {});
        }
      });
    },
  ).current;
  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 60,
    minimumViewTime: 400,
  }).current;

  // ---- Collapsing header interpolations ------------------------------------
  const taglineOpacity = scrollY.interpolate({
    inputRange: [0, 40],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const taglineHeight = scrollY.interpolate({
    inputRange: [0, 40],
    outputRange: [18, 0],
    extrapolate: 'clamp',
  });
  const headerShadowOpacity = scrollY.interpolate({
    inputRange: [0, 24],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bg} />

      <Animated.View
        style={[
          styles.headerWrap,
          {
            shadowOpacity: headerShadowOpacity.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 0.1],
            }),
          },
        ]}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.brandRow}>
              <View style={styles.brandMark} />
              <Text style={styles.brand}>
                Guised<Text style={styles.brandAccent}> Up</Text>
              </Text>
            </View>
            <Pressable
              onPress={() => setProfileView({profile: me, isSelf: true})}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Open your profile"
              style={({pressed}) => [styles.avatarBtn, pressed && styles.avatarBtnPressed]}>
              {me ? (
                <Avatar author={me} size={38} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarPlaceholderText}>♦</Text>
                </View>
              )}
            </Pressable>
          </View>
          <Animated.Text
            style={[styles.tagline, {opacity: taglineOpacity, height: taglineHeight}]}
            numberOfLines={1}>
            Real connections, not highlight reels
          </Animated.Text>
        </View>

        <SearchBar
          value={query}
          onChangeText={onChangeQuery}
          onSubmit={() => runSearch(query)}
          onClear={clearSearch}
          searching={searching}
        />
      </Animated.View>

      <Animated.View style={[styles.body, {opacity: bodyFade}]}>
        {renderBody()}
      </Animated.View>

      {/* Compose is available from the feed (hidden while searching). */}
      {!isSearchMode ? <Composer onPosted={handlePosted} /> : null}

      <Toast
        message={toast ?? ''}
        visible={toast !== null}
        onHide={() => setToast(null)}
      />

      <ProfileScreen
        visible={profileView !== null}
        profile={profileView?.profile ?? null}
        isSelf={profileView?.isSelf ?? false}
        onClose={() => setProfileView(null)}
      />
    </SafeAreaView>
  );

  function renderBody() {
    // ---- Search mode -------------------------------------------------------
    if (isSearchMode) {
      if (searching && !results) {
        return <FeedSkeleton count={4} />;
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
              {results?.length} semantic match{results?.length === 1 ? '' : 'es'} for “
              {query.trim()}”
            </Text>
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      );
    }

    // ---- Feed mode ---------------------------------------------------------
    if (feed.status === 'loading') {
      return <FeedSkeleton count={5} />;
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
      <AnimatedFlatList
        data={feed.posts}
        keyExtractor={p => `f-${p.id}`}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onEndReached={feed.loadMore}
        onEndReachedThreshold={0.4}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{nativeEvent: {contentOffset: {y: scrollY}}}],
          {useNativeDriver: false},
        )}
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
            <ActivityIndicator style={styles.footer} color={colors.accent} />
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
  headerWrap: {
    backgroundColor: colors.bg,
    zIndex: 10,
    ...shadow.soft,
    shadowOpacity: 0, // driven by scroll
  },
  header: {paddingHorizontal: spacing(4), paddingTop: spacing(2), paddingBottom: spacing(3)},
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarBtn: {borderRadius: radius.pill},
  avatarBtnPressed: {opacity: 0.7, transform: [{scale: 0.94}]},
  avatarPlaceholder: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholderText: {color: colors.accent, fontSize: 14},
  brandRow: {flexDirection: 'row', alignItems: 'center', gap: spacing(2.5)},
  brandMark: {
    width: 12,
    height: 12,
    borderRadius: 4,
    backgroundColor: colors.accent,
    transform: [{rotate: '45deg'}],
  },
  brand: {...type.display, color: colors.ink},
  brandAccent: {color: colors.accent},
  tagline: {...type.meta, color: colors.muted, marginTop: 4, marginLeft: spacing(5)},
  body: {flex: 1},
  listContent: {paddingTop: spacing(2), paddingBottom: spacing(10)},
  resultsLabel: {
    ...type.meta,
    color: colors.muted,
    paddingHorizontal: spacing(4),
    paddingBottom: spacing(3),
    paddingTop: spacing(1),
  },
  footer: {paddingVertical: spacing(6)},
  endNote: {
    ...type.meta,
    color: colors.faint,
    textAlign: 'center',
    paddingVertical: spacing(8),
  },
});
