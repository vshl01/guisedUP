import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {api} from '../api/client';
import {Avatar} from '../components/Avatar';
import {PostCard} from '../components/PostCard';
import {StateView} from '../components/StateView';
import {colors, radius, shadow, spacing, type} from '../theme';
import type {Author, Me, Post} from '../api/types';

type Profile = Me | Author;

function hasEmail(p: Profile | null): p is Me {
  return !!p && 'email' in p && typeof (p as Me).email === 'string';
}

/**
 * A single, considered Profile screen — reused for both yourself and other
 * people. For you it shows full account details (from GET /api/me); for someone
 * you tapped in the feed it shows their public identity. Framed by the product's
 * values: ranked on authenticity, not vanity metrics. No extra backend needed.
 */
export function ProfileScreen({
  visible,
  profile,
  isSelf,
  onClose,
}: {
  visible: boolean;
  profile: Profile | null;
  isSelf: boolean;
  onClose: () => void;
}) {
  // For your own profile we can fetch the full record (incl. email) if the
  // parent didn't already have it.
  const [fetchedMe, setFetchedMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  const display: Profile | null = profile ?? (isSelf ? fetchedMe : null);
  const displayId = display?.id ?? null;

  // The displayed user's own posts (newest first).
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [postsError, setPostsError] = useState(false);

  const enter = useRef(new Animated.Value(0)).current;

  const loadMe = () => {
    setError(null);
    api
      .me()
      .then(res => setFetchedMe(res.user))
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load profile.'));
  };

  useEffect(() => {
    if (!visible) {
      return;
    }
    enter.setValue(0);
    Animated.timing(enter, {
      toValue: 1,
      duration: 480,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    if (isSelf && !profile && !fetchedMe) {
      loadMe();
    }
  }, [visible, enter, isSelf, profile, fetchedMe]);

  // Fetch the displayed user's posts whenever the profile opens / changes.
  useEffect(() => {
    if (!visible || displayId == null) {
      return;
    }
    let cancelled = false;
    setPosts(null);
    setPostsError(false);
    api
      .userPosts(displayId)
      .then(res => {
        if (!cancelled) {
          setPosts(res.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPostsError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [visible, displayId]);

  const heroTranslate = enter.interpolate({inputRange: [0, 1], outputRange: [16, 0]});
  const email = hasEmail(display) ? display.email : null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close profile"
            style={({pressed}) => [styles.closeBtn, pressed && styles.pressed]}>
            <Text style={styles.closeIcon}>✕</Text>
          </Pressable>
          <Text style={styles.topTitle}>{isSelf ? 'Your profile' : 'Profile'}</Text>
          <View style={styles.closeBtn} />
        </View>

        {!display && error ? (
          <StateView
            emoji="⚠️"
            title="Couldn’t load profile"
            subtitle={error}
            actionLabel="Try again"
            onAction={loadMe}
          />
        ) : !display ? (
          <StateView loading title="Loading profile…" />
        ) : (
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}>
            {/* ---- Hero ---- */}
            <Animated.View
              style={[
                styles.hero,
                {opacity: enter, transform: [{translateY: heroTranslate}]},
              ]}>
              <View style={styles.avatarHalo}>
                <Avatar author={display} size={104} />
              </View>
              <Text style={styles.name}>{display.name}</Text>
              <Text style={styles.username}>@{display.username ?? 'someone'}</Text>

              <View style={styles.realBadge}>
                <View style={styles.realDot} />
                <Text style={styles.realText}>Real, unfiltered presence</Text>
              </View>
            </Animated.View>

            {/* ---- Details ---- */}
            <View style={styles.card}>
              <Text style={styles.cardLabel}>
                {isSelf ? 'Account details' : 'Details'}
              </Text>
              <DetailRow icon="👤" label="Name" value={display.name} />
              <DetailRow
                icon="@"
                label="Username"
                value={display.username ?? '—'}
                last={!email}
              />
              {email ? <DetailRow icon="✉️" label="Email" value={email} /> : null}
              <DetailRow icon="#" label="Account ID" value={String(display.id)} last />
            </View>

            {/* ---- Values / brand ---- */}
            <View style={[styles.card, styles.valuesCard]}>
              <Text style={styles.valuesTitle}>
                {isSelf ? 'How your feed works' : 'How this feed works'}
              </Text>
              <Text style={styles.valuesBody}>
                Guised Up ranks what {isSelf ? 'you' : 'people'} see on{' '}
                <Text style={styles.valuesStrong}>authenticity</Text>,{' '}
                <Text style={styles.valuesStrong}>real relationships</Text>, and genuine
                interests — never on likes, shares, or follower counts.
              </Text>
              <View style={styles.pillRow}>
                <ValuePill label="Authenticity" color={colors.signalAuthenticity} />
                <ValuePill label="Connection" color={colors.signalRelationship} />
                <ValuePill label="Relevance" color={colors.signalSimilarity} />
              </View>
            </View>

            {/* ---- Posts ---- */}
            <View style={styles.postsHeader}>
              <Text style={styles.postsTitle}>
                {isSelf ? 'Your posts' : 'Posts'}
              </Text>
              {posts ? (
                <Text style={styles.postsCount}>
                  {posts.length}
                  {posts.length === 20 ? '+' : ''}
                </Text>
              ) : null}
            </View>

            {posts === null && !postsError ? (
              <View style={styles.postsLoading}>
                <ActivityIndicator color={colors.accent} />
              </View>
            ) : postsError ? (
              <View style={styles.postsEmpty}>
                <Text style={styles.postsEmptyText}>Couldn’t load posts.</Text>
              </View>
            ) : posts && posts.length === 0 ? (
              <View style={styles.postsEmpty}>
                <Text style={styles.postsEmptyEmoji}>🌱</Text>
                <Text style={styles.postsEmptyText}>
                  {isSelf ? 'You haven’t posted yet.' : 'No posts yet.'}
                </Text>
              </View>
            ) : (
              <View style={styles.postsList}>
                {posts!.map((p, i) => (
                  <PostCard key={p.id} post={p} index={i} onReact={api.react} />
                ))}
              </View>
            )}

            <Text style={styles.footerNote}>Building from India, for the world ✦</Text>
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

function DetailRow({
  icon,
  label,
  value,
  last,
}: {
  icon: string;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <View style={styles.rowIcon}>
        <Text style={styles.rowIconText}>{icon}</Text>
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

function ValuePill({label, color}: {label: string; color: string}) {
  return (
    <View style={[styles.valuePill, {borderColor: color}]}>
      <View style={[styles.valuePillDot, {backgroundColor: color}]} />
      <Text style={[styles.valuePillText, {color}]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.bg},
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing(4),
    paddingVertical: spacing(3),
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {opacity: 0.6},
  closeIcon: {fontSize: 15, color: colors.inkSoft, fontWeight: '700'},
  topTitle: {...type.title, color: colors.ink},

  content: {paddingHorizontal: spacing(4), paddingBottom: spacing(12)},

  hero: {alignItems: 'center', paddingVertical: spacing(5)},
  avatarHalo: {
    padding: spacing(1.5),
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  name: {...type.display, color: colors.ink, marginTop: spacing(4)},
  username: {...type.body, color: colors.muted, marginTop: 2},
  realBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(2),
    marginTop: spacing(3),
    paddingHorizontal: spacing(3.5),
    paddingVertical: spacing(2),
    borderRadius: radius.pill,
    backgroundColor: colors.positiveSoft,
  },
  realDot: {width: 7, height: 7, borderRadius: 4, backgroundColor: colors.positive},
  realText: {...type.tiny, color: colors.positive},

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing(4),
    marginTop: spacing(4),
    ...shadow.soft,
  },
  cardLabel: {
    ...type.micro,
    color: colors.muted,
    textTransform: 'uppercase',
    marginBottom: spacing(2),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing(3),
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLast: {borderBottomWidth: 0, paddingBottom: spacing(1)},
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing(3),
  },
  rowIconText: {fontSize: 16, color: colors.inkSoft, fontWeight: '700'},
  rowText: {flex: 1},
  rowLabel: {...type.tiny, color: colors.muted},
  rowValue: {...type.body, color: colors.ink, marginTop: 1},

  valuesCard: {backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong},
  valuesTitle: {...type.title, color: colors.ink, marginBottom: spacing(2)},
  valuesBody: {...type.body, color: colors.inkSoft},
  valuesStrong: {color: colors.ink, fontWeight: '700'},
  pillRow: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2), marginTop: spacing(4)},
  valuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(1.5),
    paddingHorizontal: spacing(3),
    paddingVertical: spacing(1.5),
    borderRadius: radius.pill,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  valuePillDot: {width: 6, height: 6, borderRadius: 3},
  valuePillText: {...type.tiny},

  postsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing(7),
    marginBottom: spacing(1),
  },
  postsTitle: {...type.title, color: colors.ink},
  postsCount: {
    ...type.tiny,
    color: colors.muted,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: spacing(2.5),
    paddingVertical: spacing(1),
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  // PostCard brings its own horizontal margin, so cancel the content padding.
  postsList: {marginHorizontal: -spacing(4), marginTop: spacing(3)},
  postsLoading: {paddingVertical: spacing(8), alignItems: 'center'},
  postsEmpty: {paddingVertical: spacing(8), alignItems: 'center', gap: spacing(2)},
  postsEmptyEmoji: {fontSize: 30},
  postsEmptyText: {...type.body, color: colors.muted},
  footerNote: {
    ...type.meta,
    color: colors.faint,
    textAlign: 'center',
    marginTop: spacing(8),
  },
});
