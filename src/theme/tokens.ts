import type { TextStyle } from 'react-native';

/**
 * Garage design tokens. See DESIGN.md for the reasoning behind every value.
 * Nothing outside src/theme may hardcode a color, size, radius, or spring.
 */

export const fonts = {
  display: 'BigShouldersDisplay_700Bold',
  displaySemi: 'BigShouldersDisplay_600SemiBold',
  body: 'InstrumentSans_400Regular',
  bodyMedium: 'InstrumentSans_500Medium',
  bodySemi: 'InstrumentSans_600SemiBold',
  mono: 'ChivoMono_400Regular',
  monoMedium: 'ChivoMono_500Medium',
} as const;

/**
 * Arabic faces for the same roles. None of the three Latin faces carry Arabic
 * glyphs, so Arabic on them falls back to the system font and the design stops
 * being the design.
 *
 * Cairo takes display (geometric, slightly condensed: the nearest Arabic energy
 * to Big Shoulders). IBM Plex Sans Arabic takes body and the label role, and is
 * a near sibling of Instrument Sans with exactly the 400/500/600 we use.
 *
 * `mono` is deliberately absent. Numerals stay Chivo Mono in both languages,
 * because Garage writes Western digits in Arabic too (see DESIGN.md section 8),
 * which keeps the odometer's per-digit 0-9 strips and every gauge readout
 * exactly as designed.
 */
export const arabicFonts = {
  display: 'Cairo_700Bold',
  displaySemi: 'Cairo_600SemiBold',
  body: 'IBMPlexSansArabic_400Regular',
  bodyMedium: 'IBMPlexSansArabic_500Medium',
  bodySemi: 'IBMPlexSansArabic_600SemiBold',
  /** The stamped label role. Chivo Mono cannot set Arabic. */
  label: 'IBMPlexSansArabic_500Medium',
} as const;

export const space = {
  xs2: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xl2: 24,
  xl3: 32,
  xl4: 48,
  xl5: 64,
} as const;

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 30,
  pill: 999,
} as const;

export const hitTarget = 44;

/** Dark: the night garage. Amber is emitted light in a warm-black world. */
export const darkColors = {
  bg: '#0D0C0A',
  surface: '#16140F',
  card: '#201C15',
  inset: '#14120D',
  hairline: '#332D22',
  stroke: '#7A6E58',
  text: '#F5F1E8',
  textSecondary: '#C9C0B0',
  textMuted: '#A29883',
  accent: '#FFB000',
  accentText: '#FFB000',
  glowCore: '#FFD24D',
  accentDim: '#8A6A33',
  accentDisabled: '#66512A',
  onAccent: '#0D0C0A',
  danger: '#FF4438',
  dangerText: '#FF4438',
  success: '#7BD88F',
  successText: '#7BD88F',
  statusUpcoming: '#8A6A33',
  statusDueSoon: '#FFB000',
  statusOverdue: '#FF4438',
  skeleton: '#2A251C',
  scrim: 'rgba(6, 5, 3, 0.62)',
  glow: 'rgba(255, 176, 0, 0.16)',
  /** `bg` at zero alpha. Fading to 'transparent' passes through black on the way. */
  bgClear: 'rgba(13, 12, 10, 0)',
  /** Warms the glass, so it reads as smoked rather than as system gray. */
  glassTint: 'rgba(22, 20, 15, 0.5)',
  /** Stands in for glass where the platform has none. */
  glassSolid: 'rgba(22, 20, 15, 0.95)',
} as const;

/** Light: the printed spec sheet. Paper, ink, stamped labels. */
export const lightColors: ThemeColors = {
  bg: '#FAF7F2',
  surface: '#F4F1EA',
  card: '#FFFFFF',
  inset: '#F1EDE6',
  hairline: '#E4DCCE',
  stroke: '#8E8267',
  text: '#171410',
  textSecondary: '#57503F',
  textMuted: '#6E6558',
  accent: '#FFB000',
  accentText: '#8A5A00',
  glowCore: '#FFD24D',
  accentDim: '#C9A96A',
  accentDisabled: '#E3CFA6',
  onAccent: '#171410',
  danger: '#C21F14',
  dangerText: '#C21F14',
  success: '#177A45',
  successText: '#177A45',
  statusUpcoming: '#A8834A',
  statusDueSoon: '#8A5A00',
  statusOverdue: '#C21F14',
  skeleton: '#EAE5DB',
  scrim: 'rgba(23, 20, 16, 0.38)',
  glow: 'rgba(138, 90, 0, 0.14)',
  bgClear: 'rgba(250, 247, 242, 0)',
  glassTint: 'rgba(250, 247, 242, 0.5)',
  glassSolid: 'rgba(250, 247, 242, 0.95)',
};

export type ThemeColors = { -readonly [K in keyof typeof darkColors]: string };
export type ColorToken = keyof ThemeColors;

/** Type roles. numHero (the 64pt odometer) lives in the Odometer component as per-digit cells. */
export const type = {
  displayXL: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44 },
  displayL: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32 },
  title: { fontFamily: fonts.displaySemi, fontSize: 20, lineHeight: 26 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  bodyMedium: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 23 },
  bodySemi: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  smallMedium: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  label: {
    fontFamily: fonts.monoMedium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.55,
    textTransform: 'uppercase',
  },
  numL: { fontFamily: fonts.monoMedium, fontSize: 32, lineHeight: 38 },
  numM: { fontFamily: fonts.mono, fontSize: 24, lineHeight: 30 },
} as const satisfies Record<string, TextStyle>;

export type TypeRole = keyof typeof type;

/**
 * The same roles set in Arabic.
 *
 * Two things change beyond the family. Line heights go up roughly 15%: Arabic
 * carries dots below the baseline and hamzas above it, and at the Latin line
 * heights the diacritics clip on Android. And `label` loses its letter spacing
 * and its uppercase transform, because Arabic is cursive: tracking is inserted
 * between glyphs, which pulls apart letters that are required to join, and
 * there is no upper case to transform to.
 */
export const arabicType = {
  displayXL: { fontFamily: arabicFonts.display, fontSize: 40, lineHeight: 52 },
  displayL: { fontFamily: arabicFonts.display, fontSize: 28, lineHeight: 38 },
  title: { fontFamily: arabicFonts.displaySemi, fontSize: 20, lineHeight: 30 },
  body: { fontFamily: arabicFonts.body, fontSize: 16, lineHeight: 26 },
  bodyMedium: { fontFamily: arabicFonts.bodyMedium, fontSize: 16, lineHeight: 26 },
  bodySemi: { fontFamily: arabicFonts.bodySemi, fontSize: 16, lineHeight: 26 },
  small: { fontFamily: arabicFonts.body, fontSize: 14, lineHeight: 23 },
  smallMedium: { fontFamily: arabicFonts.bodyMedium, fontSize: 14, lineHeight: 23 },
  caption: { fontFamily: arabicFonts.body, fontSize: 12, lineHeight: 19 },
  label: {
    fontFamily: arabicFonts.label,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0,
    textTransform: 'none',
  },
  // Numerals are machined in both languages, and Western digits set in Chivo
  // Mono are the point of the odometer. Unchanged on purpose.
  numL: type.numL,
  numM: type.numM,
} as const satisfies Record<TypeRole, TextStyle>;

/** The type scale for a language. `type` is the Latin one. */
export function typeFor(language: 'en' | 'ar'): Record<TypeRole, TextStyle> {
  return language === 'ar' ? arabicType : type;
}

/** Body and label families for raw TextInput styling, which cannot use AppText. */
export function fontsFor(language: 'en' | 'ar') {
  return language === 'ar' ? { ...fonts, ...arabicFonts } : { ...fonts, label: fonts.monoMedium };
}

/** Odometer hero numeral size, used by the Odometer's per-digit cells. */
export const numHeroSize = 64;

/**
 * Calm on purpose: 1.5, 3 and 5% overshoot for the first three. They were 9, 12
 * and 21 once, which people described as bouncing hard. Raise stiffness for
 * speed; dropping damping is what brings the bounce back.
 */
export const springs = {
  /** Buttons, presses, small state changes. */
  snappy: { damping: 22, stiffness: 190, mass: 1 },
  /** Larger surfaces settling: cards, gauge needles, timeline entries. */
  settle: { damping: 15, stiffness: 100, mass: 1 },
  /** The radial FAB and reveal choreography, a touch of overshoot. */
  bloom: { damping: 15, stiffness: 115, mass: 1 },
  /**
   * Bottom sheets only. Overshoot scales with the distance travelled, so a
   * spring that reads as a nudge on a needle throws a full-height sheet dozens
   * of points past its stop. This one lands.
   */
  sheet: { damping: 19, stiffness: 110, mass: 1 },
} as const;

/** Per-element-group entrance stagger, in ms. */
export const staggerStep = 50;

export const durations = {
  /** Fades only. Anything touched uses springs. */
  fade: 180,
  fadeFast: 120,
} as const;
