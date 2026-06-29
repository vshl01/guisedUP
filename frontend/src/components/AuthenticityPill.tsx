import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {colors, radius, type} from '../theme';

/**
 * Small badge surfacing the post's authenticity score — the signal that makes
 * Guised Up different. Genuine posts wear it as a quiet "Real" mark; we hide it
 * for low scores rather than shaming them.
 */
export function AuthenticityPill({score}: {score: number}) {
  if (score < 0.75) {
    return null;
  }
  const strong = score >= 0.9;
  return (
    <View style={[styles.pill, strong && styles.pillStrong]}>
      <View style={[styles.dot, strong && styles.dotStrong]} />
      <Text style={[styles.label, strong && styles.labelStrong]}>
        {strong ? 'Real' : 'Genuine'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  pillStrong: {backgroundColor: '#E7F1EA'},
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.faint,
    marginRight: 5,
  },
  dotStrong: {backgroundColor: colors.positive},
  label: {...type.tiny, color: colors.muted},
  labelStrong: {color: colors.positive},
});
