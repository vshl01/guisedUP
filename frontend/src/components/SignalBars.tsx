import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleSheet, Text, View} from 'react-native';
import {colors, radius, spacing, type} from '../theme';
import type {RankingBreakdown} from '../api/types';

/**
 * "Why you're seeing this" — the transparency layer that makes Guised Up's feed
 * trustworthy. We visualize the four ranking signals the brief calls for, each
 * as an animated bar that fills on reveal. This is the product's whole thesis,
 * made legible: ranked on connection & authenticity, never on raw engagement.
 */
const SIGNALS: {
  key: keyof Omit<RankingBreakdown, 'score'>;
  label: string;
  color: string;
}[] = [
  {key: 'similarity', label: 'Matches your interests', color: colors.signalSimilarity},
  {key: 'relationship', label: 'Closeness to author', color: colors.signalRelationship},
  {key: 'authenticity', label: 'Authenticity', color: colors.signalAuthenticity},
  {key: 'recency', label: 'Freshness', color: colors.signalRecency},
];

function Bar({value, color, delay}: {value: number; color: string; delay: number}) {
  const fill = useRef(new Animated.Value(0)).current;
  const pct = Math.max(0, Math.min(1, value));

  useEffect(() => {
    const anim = Animated.timing(fill, {
      toValue: pct,
      duration: 620,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false, // animating width
    });
    anim.start();
    return () => anim.stop();
  }, [fill, pct, delay]);

  const width = fill.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, {width, backgroundColor: color}]} />
    </View>
  );
}

export function SignalBars({ranking}: {ranking: RankingBreakdown}) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Why you're seeing this</Text>
      {SIGNALS.map((s, i) => (
        <View style={styles.row} key={s.key}>
          <Text style={styles.label} numberOfLines={1}>
            {s.label}
          </Text>
          <Bar value={ranking[s.key]} color={s.color} delay={i * 90} />
          <Text style={styles.value}>{Math.round(ranking[s.key] * 100)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: spacing(3),
    paddingTop: spacing(3),
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing(2.5),
  },
  heading: {...type.micro, color: colors.muted, textTransform: 'uppercase'},
  row: {flexDirection: 'row', alignItems: 'center', gap: spacing(2.5)},
  label: {...type.meta, color: colors.inkSoft, width: 132},
  track: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: {height: '100%', borderRadius: radius.pill},
  value: {...type.tiny, color: colors.muted, width: 24, textAlign: 'right'},
});
