import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {colors, radius, spacing, type} from '../theme';

/** Centered status block reused for loading / empty / error states. */
export function StateView({
  emoji,
  title,
  subtitle,
  actionLabel,
  onAction,
  loading,
}: {
  emoji?: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  loading?: boolean;
}) {
  return (
    <View style={styles.wrap}>
      {loading ? (
        <ActivityIndicator size="large" color={colors.accent} />
      ) : emoji ? (
        <Text style={styles.emoji}>{emoji}</Text>
      ) : null}
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={({pressed}) => [styles.button, pressed && styles.buttonPressed]}>
          <Text style={styles.buttonText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing(10),
    paddingVertical: spacing(16),
    gap: spacing(2),
  },
  emoji: {fontSize: 40, marginBottom: spacing(1)},
  title: {...type.title, color: colors.ink, textAlign: 'center'},
  subtitle: {...type.body, color: colors.muted, textAlign: 'center'},
  button: {
    marginTop: spacing(4),
    backgroundColor: colors.accent,
    paddingHorizontal: spacing(6),
    paddingVertical: spacing(3),
    borderRadius: radius.pill,
  },
  buttonPressed: {opacity: 0.8},
  buttonText: {...type.meta, color: '#FFFFFF', fontWeight: '700'},
});
