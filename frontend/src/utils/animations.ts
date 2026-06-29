/**
 * Animation helpers built on React Native's core Animated / LayoutAnimation
 * APIs — zero native dependencies, so the build stays rock-solid while still
 * feeling fluid and intentional.
 */
import {
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';

// LayoutAnimation needs an opt-in on Android (old arch). Safe no-op otherwise.
if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/** A soft, organic expand/collapse used for the ranking breakdown reveal. */
export function animateLayout(duration = 280) {
  LayoutAnimation.configureNext({
    duration,
    create: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
    update: {type: LayoutAnimation.Types.spring, springDamping: 0.85},
    delete: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
  });
}

/** Spring config that feels lively but not bouncy — used for press/pop effects. */
export const springConfig = {
  tension: 180,
  friction: 12,
  useNativeDriver: true,
};

/** A punchier spring for the reaction "pop". */
export const popSpring = {
  tension: 320,
  friction: 7,
  useNativeDriver: true,
};
