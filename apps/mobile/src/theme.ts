// The only place colours, spacing and type live. Primitives in src/ui read
// from here; screens compose primitives and never hardcode a value.
// No shadows, gradients or glows: there are deliberately no tokens for them.

export const color = {
  bg: '#000000',
  text: '#FFFFFF',
  muted: '#8A8A8A',
  // The red "recording" dot. Use sparingly: one accent per screen at most.
  accent: '#FF4D2E',
  line: '#1F1F1F',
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
  title: { fontFamily: font.bold, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: font.medium, fontSize: 12, lineHeight: 16 },
  stamp: { fontFamily: font.medium, fontSize: 14, lineHeight: 16, letterSpacing: 1.5 },
} as const;

export const radius = { sm: 2, full: 999 } as const;

export type TextVariant = keyof typeof type;
export type TextTone = 'text' | 'muted' | 'accent';
