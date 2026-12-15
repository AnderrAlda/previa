// The only place colours, spacing and type live. Primitives in src/ui read
// from here; screens compose primitives and never hardcode a value.
// No shadows, gradients or glows: there are deliberately no tokens for them.

// Contrast is tested in test/design-tokens.test.mjs: every text tone is AA (4.5:1) on every surface.
export const color = {
  // Surfaces, darkest first: the screen, a card on it, and something raised on a card (sheet, toast).
  bg: '#000000',
  surface: '#0E0E0E',
  raised: '#1C1C1C',
  text: '#FFFFFF',
  muted: '#8A8A8A',
  // The second grey: control outlines, inactive icons, placeholders' frames. 3:1, so never for text.
  faint: '#6B6B6B',
  // The red "recording" dot. Use sparingly: one accent per screen at most.
  accent: '#FF4D2E',
  // Hairlines between rows. Decorative, below 3:1 on purpose.
  line: '#1F1F1F',
  // The flat dim behind a sheet.
  scrim: 'rgba(0,0,0,0.6)',
  // Behind a name printed over the map: what lies under it fades to a trace.
  veil: 'rgba(14,14,14,0.9)',
  // Avatar backgrounds for initials, picked by a stable hash of the person's id. All carry white at AA.
  avatar: ['#8C2F1E', '#2C4C86', '#2B6A4C', '#6E3A86', '#7A5A12', '#4A4A4A'],
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 40,
  xxl: 64,
} as const;

// One family, Space Grotesk. Android ignores fontWeight on custom fonts, so
// each weight is its own family name, matching the keys loaded in _layout.
export const font = {
  regular: 'SpaceGrotesk_400Regular',
  medium: 'SpaceGrotesk_500Medium',
  bold: 'SpaceGrotesk_700Bold',
} as const;

export const type = {
  // Big numbers and covers: a stat, a year in review.
  display: { fontFamily: font.bold, fontSize: 48, lineHeight: 52, letterSpacing: -1.5 },
  title: { fontFamily: font.bold, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  headline: { fontFamily: font.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: font.medium, fontSize: 12, lineHeight: 16 },
  stamp: { fontFamily: font.medium, fontSize: 14, lineHeight: 16, letterSpacing: 1.5 },
} as const;

export const radius = { sm: 2, md: 8, lg: 16, full: 999 } as const;

export const size = { icon: 20, iconSmall: 16, touch: 44, avatar: { sm: 28, md: 40, lg: 72 } } as const;

export type TextVariant = keyof typeof type;
export type TextTone = 'text' | 'muted' | 'accent';
