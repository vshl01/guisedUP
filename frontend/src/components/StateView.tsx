import React, {useEffect, useRef} from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {colors, radius, shadow, spacing, type} from '../theme';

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
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [enter]);

  const translateY = enter.interpolate({inputRange: [0, 1], outputRange: [12, 0]});
  const scale = enter.interpolate({inputRange: [0, 1], outputRange: [0.94, 1]});

  return (
    <View style={styles.wrap}>
      <Animated.View
        style={[styles.inner, {opacity: enter, transform: [{translateY}, {scale}]}]}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.accent} />
        ) : emoji ? (
          <View style={styles.emojiBadge}>
            <Text style={styles.emoji}>{emoji}</Text>
          </View>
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
      </Animated.View>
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
  },
  inner: {alignItems: 'center', gap: spacing(2)},
  emojiBadge: {
    width: 76,
    height: 76,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing(2),
    ...shadow.soft,
  },
  emoji: {fontSize: 36},
  title: {...type.title, color: colors.ink, textAlign: 'center'},
  subtitle: {...type.body, color: colors.muted, textAlign: 'center'},
  button: {
    marginTop: spacing(4),
    backgroundColor: colors.accent,
    paddingHorizontal: spacing(6),
    paddingVertical: spacing(3),
    borderRadius: radius.pill,
    ...shadow.accent,
  },
  buttonPressed: {opacity: 0.85, transform: [{scale: 0.97}]},
  buttonText: {...type.meta, color: '#FFFFFF', fontWeight: '700'},
});
