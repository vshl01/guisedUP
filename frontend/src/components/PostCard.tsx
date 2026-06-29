import React, {memo, useEffect, useRef, useState} from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {colors, radius, shadow, spacing, type} from '../theme';
import {timeAgo} from '../utils/format';
import {animateLayout, popSpring} from '../utils/animations';
import {Avatar} from './Avatar';
import {AuthenticityPill} from './AuthenticityPill';
import {SignalBars} from './SignalBars';
import type {Author, Post} from '../api/types';

interface Props {
  post: Post;
  index?: number;
  onReact: (postId: number) => Promise<void>;
  onOpenProfile?: (author: Author) => void;
}

const BURST = [-26, -14, 0, 14, 26]; // x-offsets for the heart particles

function PostCardBase({post, index = 0, onReact, onOpenProfile}: Props) {
  // ---- Optimistic reaction state (instant tap, rolls back on failure) -------
  const [reacted, setReacted] = useState(false);
  const [count, setCount] = useState(post.reaction_count);
  const [pending, setPending] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // ---- Entrance animation (fade + rise), once on mount ---------------------
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 460,
      delay: Math.min(index, 6) * 55, // gentle stagger, capped so late cards aren't slow
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [enter, index]);

  // ---- Reaction "pop" + floating-heart burst -------------------------------
  const heartScale = useRef(new Animated.Value(1)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const [bursting, setBursting] = useState(false);

  const playReactionFx = () => {
    heartScale.setValue(0.6);
    Animated.spring(heartScale, {toValue: 1, ...popSpring}).start();

    setBursting(true);
    burst.setValue(0);
    Animated.timing(burst, {
      toValue: 1,
      duration: 720,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => setBursting(false));
  };

  const toggleReact = async () => {
    if (pending || reacted) {
      return;
    }
    setPending(true);
    setReacted(true);
    setCount(c => c + 1);
    playReactionFx();
    try {
      await onReact(post.id);
    } catch {
      setReacted(false);
      setCount(c => Math.max(0, c - 1));
    } finally {
      setPending(false);
    }
  };

  const toggleExpanded = () => {
    animateLayout();
    setExpanded(e => !e);
  };

  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const imgOpacity = useRef(new Animated.Value(0)).current;
  const onImgLoad = () => {
    setImgLoaded(true);
    Animated.timing(imgOpacity, {
      toValue: 1,
      duration: 380,
      useNativeDriver: true,
    }).start();
  };

  const translateY = enter.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });

  return (
    <Animated.View
      style={[
        styles.card,
        {opacity: enter, transform: [{translateY}]},
      ]}>
      <Pressable
        onPress={() => onOpenProfile?.(post.author)}
        disabled={!onOpenProfile}
        accessibilityRole="button"
        accessibilityLabel={`Open ${post.author.name}'s profile`}
        style={({pressed}) => [styles.header, pressed && onOpenProfile && styles.headerPressed]}>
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
      </Pressable>

      <Text style={styles.body}>{post.body}</Text>

      {post.image_url && !imgFailed ? (
        <View style={styles.imageWrap}>
          {!imgLoaded ? <View style={styles.imagePlaceholder} /> : null}
          <Animated.Image
            source={{uri: post.image_url}}
            style={[styles.image, {opacity: imgOpacity}]}
            resizeMode="cover"
            onLoad={onImgLoad}
            onError={() => setImgFailed(true)}
          />
        </View>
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
          <View>
            <Animated.Text
              style={[
                styles.heart,
                reacted && styles.heartActive,
                {transform: [{scale: heartScale}]},
              ]}>
              {reacted ? '♥' : '♡'}
            </Animated.Text>
            {bursting ? <HeartBurst progress={burst} /> : null}
          </View>
          <Text style={[styles.reactCount, reacted && styles.reactCountActive]}>
            {count}
          </Text>
        </Pressable>

        {typeof post.similarity === 'number' ? (
          <View style={styles.matchPill}>
            <Text style={styles.matchHint}>
              {Math.round(post.similarity * 100)}% match
            </Text>
          </View>
        ) : post.ranking ? (
          <Pressable
            onPress={toggleExpanded}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Why you're seeing this"
            style={({pressed}) => [styles.whyButton, pressed && styles.whyPressed]}>
            <Text style={styles.whyText}>Why this</Text>
            <Text style={[styles.chevron, expanded && styles.chevronUp]}>⌄</Text>
          </Pressable>
        ) : null}
      </View>

      {expanded && post.ranking ? <SignalBars ranking={post.ranking} /> : null}
    </Animated.View>
  );
}

/** A small burst of hearts that float up & out when you react. */
function HeartBurst({progress}: {progress: Animated.Value}) {
  return (
    <View pointerEvents="none" style={styles.burstLayer}>
      {BURST.map((dx, i) => {
        const translateY = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -34 - (i % 2) * 10],
        });
        const translateX = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, dx],
        });
        const opacity = progress.interpolate({
          inputRange: [0, 0.15, 1],
          outputRange: [0, 1, 0],
        });
        const scale = progress.interpolate({
          inputRange: [0, 0.3, 1],
          outputRange: [0.4, 1, 0.6],
        });
        return (
          <Animated.Text
            key={i}
            style={[
              styles.particle,
              {opacity, transform: [{translateX}, {translateY}, {scale}]},
            ]}>
            ♥
          </Animated.Text>
        );
      })}
    </View>
  );
}

export const PostCard = memo(PostCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing(4),
    marginHorizontal: spacing(4),
    marginBottom: spacing(3),
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  header: {flexDirection: 'row', alignItems: 'center'},
  headerPressed: {opacity: 0.6},
  headerText: {flex: 1, marginLeft: spacing(3)},
  nameRow: {flexDirection: 'row', alignItems: 'center', gap: spacing(2)},
  name: {...type.title, color: colors.ink, flexShrink: 1},
  meta: {...type.meta, color: colors.muted, marginTop: 2},
  body: {...type.body, color: colors.inkSoft, marginTop: spacing(3)},
  imageWrap: {
    marginTop: spacing(3),
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
  },
  imagePlaceholder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surfaceAlt,
  },
  image: {width: '100%', height: 200},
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
  reactButtonPressed: {opacity: 0.65, transform: [{scale: 0.96}]},
  heart: {fontSize: 17, color: colors.muted},
  heartActive: {color: colors.accent},
  reactCount: {...type.meta, color: colors.muted},
  reactCountActive: {color: colors.accent},
  burstLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  particle: {position: 'absolute', fontSize: 13, color: colors.accent},
  matchPill: {
    paddingHorizontal: spacing(2.5),
    paddingVertical: spacing(1),
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  matchHint: {...type.tiny, color: colors.accentDeep},
  whyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(1),
    paddingVertical: spacing(1),
    paddingHorizontal: spacing(2),
  },
  whyPressed: {opacity: 0.6},
  whyText: {...type.tiny, color: colors.muted},
  chevron: {fontSize: 13, color: colors.muted, marginTop: -2},
  chevronUp: {transform: [{rotate: '180deg'}], marginTop: 2},
});
