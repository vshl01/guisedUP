/**
 * Design tokens for Guised Up.
 *
 * The brand is "show up authentically — no curated highlight reels". The UI
 * leans into that: warm paper background instead of clinical white, a single
 * confident coral accent, calm ink-on-paper type, soft borders over hard
 * shadows. Quiet and human, not loud and engagement-baity — but with motion
 * and depth that make it feel alive and considered.
 */
import {Platform} from 'react-native';

export const colors = {
  bg: '#FAF7F2', // warm paper
  bgTint: '#F6F1E9', // very subtle deeper paper for layered sections
  surface: '#FFFFFF',
  surfaceAlt: '#F4EFE7',
  ink: '#1C1A17', // near-black, slightly warm
  inkSoft: '#4A453E',
  muted: '#8A8175',
  faint: '#B8B0A4',
  border: '#ECE5DB',
  borderStrong: '#E0D7C9',
  accent: '#E8542F', // Guised Up coral
  accentDeep: '#C8431F',
  accentSoft: '#FDEDE7',
  accentGlow: 'rgba(232, 84, 47, 0.18)',
  positive: '#3F7A56',
  positiveSoft: '#E7F1EA',
  danger: '#C0432B',

  // Signal accent hues for the ranking breakdown — each ranking dimension gets
  // its own calm, distinguishable color.
  signalSimilarity: '#3D6E8E',
  signalRelationship: '#E8542F',
  signalAuthenticity: '#3F7A56',
  signalRecency: '#C9852B',
};

export const spacing = (n: number) => n * 4;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
};

export const type = {
  display: {fontSize: 27, fontWeight: '800' as const, letterSpacing: -0.6},
  title: {fontSize: 17, fontWeight: '700' as const},
  body: {fontSize: 15.5, lineHeight: 23},
  meta: {fontSize: 13, fontWeight: '500' as const},
  tiny: {fontSize: 11.5, fontWeight: '600' as const, letterSpacing: 0.3},
  micro: {fontSize: 10.5, fontWeight: '700' as const, letterSpacing: 0.4},
};

/** Soft, warm elevation. Cross-platform (iOS shadow* + Android elevation). */
export const shadow = {
  card: Platform.select({
    ios: {
      shadowColor: '#7A6A4F',
      shadowOpacity: 0.12,
      shadowRadius: 16,
      shadowOffset: {width: 0, height: 6},
    },
    android: {elevation: 3},
    default: {},
  }),
  soft: Platform.select({
    ios: {
      shadowColor: '#7A6A4F',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: {width: 0, height: 3},
    },
    android: {elevation: 2},
    default: {},
  }),
  accent: Platform.select({
    ios: {
      shadowColor: colors.accent,
      shadowOpacity: 0.35,
      shadowRadius: 12,
      shadowOffset: {width: 0, height: 5},
    },
    android: {elevation: 4},
    default: {},
  }),
};

/** Motion tokens — keep timings consistent and intentional across the app. */
export const motion = {
  fast: 160,
  base: 260,
  slow: 420,
  stagger: 55, // per-item entrance offset
};

// Deterministic, muted avatar colors so a username always maps to the same hue.
export const avatarPalette = [
  '#E8542F',
  '#C9852B',
  '#3F7A56',
  '#3D6E8E',
  '#8A5A9E',
  '#B0524E',
];

// A complementary second hue per avatar for a subtle gradient feel.
export const avatarPaletteAlt = [
  '#F2814F',
  '#E0A645',
  '#5A9A72',
  '#5589AB',
  '#A878BC',
  '#CB6F69',
];
