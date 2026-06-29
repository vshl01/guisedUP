/**
 * Design tokens for Guised Up.
 *
 * The brand is "show up authentically — no curated highlight reels". The UI
 * leans into that: warm paper background instead of clinical white, a single
 * confident coral accent, calm ink-on-paper type, soft borders over hard
 * shadows. Quiet and human, not loud and engagement-baity.
 */
export const colors = {
  bg: '#FAF7F2', // warm paper
  surface: '#FFFFFF',
  surfaceAlt: '#F4EFE7',
  ink: '#1C1A17', // near-black, slightly warm
  inkSoft: '#4A453E',
  muted: '#8A8175',
  faint: '#B8B0A4',
  border: '#ECE5DB',
  accent: '#E8542F', // Guised Up coral
  accentSoft: '#FDEDE7',
  positive: '#3F7A56',
  danger: '#C0432B',
};

export const spacing = (n: number) => n * 4;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
};

export const type = {
  display: {fontSize: 26, fontWeight: '700' as const, letterSpacing: -0.5},
  title: {fontSize: 17, fontWeight: '700' as const},
  body: {fontSize: 15.5, lineHeight: 23},
  meta: {fontSize: 13, fontWeight: '500' as const},
  tiny: {fontSize: 11.5, fontWeight: '600' as const, letterSpacing: 0.3},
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
