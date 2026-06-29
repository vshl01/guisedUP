import React, {memo, useState} from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {colors, radius, spacing, type} from '../theme';
import {timeAgo} from '../utils/format';
import {Avatar} from './Avatar';
import {AuthenticityPill} from './AuthenticityPill';
import type {Post} from '../api/types';

interface Props {
  post: Post;
  onReact: (postId: number) => Promise<void>;
}

function PostCardBase({post, onReact}: Props) {
  // Optimistic reaction state so the tap feels instant; rolls back on failure.
  const [reacted, setReacted] = useState(false);
  const [count, setCount] = useState(post.reaction_count);
  const [pending, setPending] = useState(false);

  const toggleReact = async () => {
    if (pending || reacted) {
      return;
    }
    setPending(true);
    setReacted(true);
    setCount(c => c + 1);
    try {
      await onReact(post.id);
    } catch {
      setReacted(false);
      setCount(c => Math.max(0, c - 1));
    } finally {
      setPending(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Avatar author={post.author} />
        <View style={styles.headerText}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {post.author.name}
            </Text>
            <AuthenticityPill score={post.authenticity_score} />
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            @{post.author.username ?? 'someone'} · {timeAgo(post.created_at)}
          </Text>
        </View>
      </View>

      <Text style={styles.body}>{post.body}</Text>

      {post.image_url ? (
        <Image source={{uri: post.image_url}} style={styles.image} resizeMode="cover" />
      ) : null}

      <View style={styles.footer}>
        <Pressable
          onPress={toggleReact}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="React to this post"
          style={({pressed}) => [
            styles.reactButton,
            reacted && styles.reactButtonActive,
            pressed && styles.reactButtonPressed,
          ]}>
          <Text style={[styles.heart, reacted && styles.heartActive]}>
            {reacted ? '♥' : '♡'}
          </Text>
          <Text style={[styles.reactCount, reacted && styles.reactCountActive]}>
            {count}
          </Text>
        </Pressable>

        {typeof post.similarity === 'number' ? (
          <Text style={styles.matchHint}>
            {Math.round(post.similarity * 100)}% match
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export const PostCard = memo(PostCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing(4),
    marginHorizontal: spacing(4),
    marginBottom: spacing(3),
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: {flexDirection: 'row', alignItems: 'center'},
  headerText: {flex: 1, marginLeft: spacing(3)},
  nameRow: {flexDirection: 'row', alignItems: 'center', gap: spacing(2)},
  name: {...type.title, color: colors.ink, flexShrink: 1},
  meta: {...type.meta, color: colors.muted, marginTop: 2},
  body: {...type.body, color: colors.inkSoft, marginTop: spacing(3)},
  image: {
    width: '100%',
    height: 190,
    borderRadius: radius.md,
    marginTop: spacing(3),
    backgroundColor: colors.surfaceAlt,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing(3),
  },
  reactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing(1.5),
    paddingHorizontal: spacing(3),
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    gap: spacing(1.5),
  },
  reactButtonActive: {backgroundColor: colors.accentSoft},
  reactButtonPressed: {opacity: 0.65},
  heart: {fontSize: 16, color: colors.muted},
  heartActive: {color: colors.accent},
  reactCount: {...type.meta, color: colors.muted},
  reactCountActive: {color: colors.accent},
  matchHint: {...type.tiny, color: colors.faint},
});
