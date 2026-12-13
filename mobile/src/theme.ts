// Colours and fonts from the approved mockup (design/mockup/). Dark only.
export const C = {
  bg: '#0F1113',
  surface: '#181B1F',
  surface2: '#21252A',
  surface3: '#262A30',
  raised: '#2C3136',
  border: '#3A4046',
  borderStrong: '#5A6168',
  line: '#23272C',
  tabBg: '#14171A',
  text: '#F2F3F1',
  soft: '#C9CED3',
  muted: '#9BA3AB',
  faint: '#848C94',
  accent: '#C8F03C',
  onAccent: '#12150A',
  warn: '#FF9F5A',
  warnBg: '#2A1E17',
  danger: '#FF6B5A',
  media: '#FFFFFF', // the exercise pictures have a white background
} as const;

// Family names are the font file names (embedded by the expo-font plugin in app.json).
export const F = {
  body: 'Barlow_400Regular',
  medium: 'Barlow_500Medium',
  semibold: 'Barlow_600SemiBold',
  bold: 'Barlow_700Bold',
  cond: 'BarlowCondensed_600SemiBold',
  condBold: 'BarlowCondensed_700Bold',
} as const;

export const GUTTER = 20;
