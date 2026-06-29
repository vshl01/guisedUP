import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import {colors, radius, shadow, spacing} from '../theme';

/**
 * Shimmering placeholder used while the feed loads — a premium-feeling stand-in
 * that mirrors the real PostCard layout, so content doesn't "pop" in from a
 * blank spinner. The highlight sweeps left→right on a gentle loop.
 */
function Shimmer({style}: {style?: any}) {
  const x = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(x, {
        toValue: 1,
        duration: 1200,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [x]);

  const opacity = x.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.45, 1, 0.45],
  });

  return <Animated.View style={[styles.block, style, {opacity}]} />;
}

function SkeletonCard() {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Shimmer style={styles.avatar} />
        <View style={styles.headerText}>
          <Shimmer style={styles.lineName} />
          <Shimmer style={styles.lineMeta} />
        </View>
      </View>
      <Shimmer style={styles.lineBodyFull} />
      <Shimmer style={styles.lineBodyFull} />
      <Shimmer style={styles.lineBodyShort} />
      <View style={styles.footer}>
        <Shimmer style={styles.pill} />
      </View>
    </View>
  );
}

/** Renders a list of skeleton cards. */
export function FeedSkeleton({count = 5}: {count?: number}) {
  return (
    <View style={styles.list}>
      {Array.from({length: count}).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {paddingTop: spacing(2)},
  block: {backgroundColor: colors.surfaceAlt, borderRadius: radius.sm},
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing(4),
    marginHorizontal: spacing(4),
    marginBottom: spacing(3),
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.soft,
  },
  row: {flexDirection: 'row', alignItems: 'center'},
  headerText: {flex: 1, marginLeft: spacing(3)},
  avatar: {width: 46, height: 46, borderRadius: 23},
  lineName: {width: '45%', height: 13, marginBottom: 8},
  lineMeta: {width: '30%', height: 10},
  lineBodyFull: {width: '100%', height: 12, marginTop: spacing(3)},
  lineBodyShort: {width: '60%', height: 12, marginTop: spacing(2)},
  footer: {marginTop: spacing(4)},
  pill: {width: 64, height: 30, borderRadius: radius.pill},
});
