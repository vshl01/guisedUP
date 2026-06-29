import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleSheet, Text} from 'react-native';
import {colors, radius, shadow, spacing, type} from '../theme';

/**
 * Lightweight transient confirmation banner. Slides down from the top, holds,
 * then fades out. Used to confirm actions (e.g. "Posted") without an intrusive
 * native alert.
 */
export function Toast({
  message,
  visible,
  onHide,
}: {
  message: string;
  visible: boolean;
  onHide: () => void;
}) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      return;
    }
    Animated.sequence([
      Animated.timing(anim, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.delay(2400),
      Animated.timing(anim, {
        toValue: 0,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(({finished}) => {
      if (finished) {
        onHide();
      }
    });
  }, [visible, anim, onHide]);

  if (!visible) {
    return null;
  }

  const translateY = anim.interpolate({inputRange: [0, 1], outputRange: [-20, 0]});

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.toast, {opacity: anim, transform: [{translateY}]}]}>
      <Text style={styles.check}>✓</Text>
      <Text style={styles.text}>{message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    top: spacing(2),
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(2),
    maxWidth: '90%',
    backgroundColor: colors.ink,
    paddingHorizontal: spacing(4),
    paddingVertical: spacing(3),
    borderRadius: radius.pill,
    zIndex: 100,
    ...shadow.card,
  },
  check: {color: colors.positive, fontSize: 15, fontWeight: '800'},
  text: {...type.meta, color: '#FFFFFF', flexShrink: 1},
});
