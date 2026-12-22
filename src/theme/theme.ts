import { Platform } from 'react-native';

export const RADII = {
  hero: 24,
  card: 20,
  button: 16,
  input: 16,
  chip: 999,
  sheetTop: 32,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  screenPadding: 16,
  cardGap: 14,
} as const;

export const GLASS_LEVELS = {
  G1: {
    fillLight: 'rgba(255, 255, 255, 0.64)',
    fillLightFallback: 'rgba(255, 248, 251, 0.94)',
    fillDark: 'rgba(255, 255, 255, 0.08)',
    blur: 22,
    borderLight: 'rgba(255, 255, 255, 0.88)',
    borderDark: 'rgba(255, 255, 255, 0.16)',
    shadowColor: '#7E0E3E',
    shadowOffsetY: 12,
    shadowRadius: 28,
    shadowOpacityLight: 0.10,
    shadowOpacityDark: 0.28,
  },
  G2: {
    fillLight: 'rgba(255, 255, 255, 0.72)',
    fillLightFallback: 'rgba(255, 248, 251, 0.95)',
    fillDark: 'rgba(255, 255, 255, 0.12)',
    blur: 26,
    borderLight: 'rgba(255, 255, 255, 0.92)',
    borderDark: 'rgba(255, 255, 255, 0.20)',
    shadowColor: '#7E0E3E',
    shadowOffsetY: 16,
    shadowRadius: 36,
    shadowOpacityLight: 0.12,
    shadowOpacityDark: 0.36,
  },
  G3: {
    fillLight: 'rgba(255, 248, 251, 0.82)',
    fillLightFallback: 'rgba(255, 248, 251, 0.96)',
    fillDark: 'rgba(17, 24, 54, 0.72)',
    blur: 36,
    borderLight: '#FFFFFF',
    borderDark: 'rgba(255, 255, 255, 0.20)',
    shadowColor: '#7E0E3E',
    shadowOffsetY: 20,
    shadowRadius: 48,
    shadowOpacityLight: 0.14,
    shadowOpacityDark: 0.44,
  },
} as const;

export const TYPOGRAPHY = {
  title: { fontSize: 24, fontWeight: '700' as const, letterSpacing: -0.35 },
  section: { fontSize: 17, fontWeight: '700' as const, letterSpacing: -0.2 },
  cardTitle: { fontSize: 16, fontWeight: '600' as const, letterSpacing: -0.1 },
  body: { fontSize: 14, fontWeight: '500' as const },
  caption: { fontSize: 12, fontWeight: '500' as const },
  overline: { fontSize: 11, fontWeight: '700' as const, letterSpacing: 0.8 },
  tabular: { fontVariant: ['tabular-nums'] as ('tabular-nums')[] },
} as const;

export const isLegacyAndroidBlurFallback =
  Platform.OS === 'android' && typeof Platform.Version === 'number' && Platform.Version < 31;

export interface NoorTheme {
  isDark: boolean;
  bgGradient: [string, string, string];
  meshBase: [string, string];
  meshPeach: string;
  meshLavender: string;
  meshBlue: string;
  heroGradient: [string, string, string];
  headerBg: string;
  surface: string;
  surfaceOpaque: string;
  surfaceSoft: string;
  surfaceHighlight: string;
  surfaceClear: string;
  surfaceLuminous: string;
  border: string;
  borderStrong: string;
  borderBottomEdge: string;
  glassRim: string;
  glassSpecular: string;
  glassInnerShadow: string;
  text: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  // Core action & honour tokens
  emerald: string;
  emeraldDeep: string;
  emeraldText: string;
  emeraldTint: string;
  emeraldGradient: [string, string];
  emeraldGlassGradient: [string, string];
  gold: string;
  goldEnd: string;
  goldGradient: [string, string];
  goldText: string;
  goldTint: string;
  danger: string;
  dangerTint: string;
  dangerLight: string;
  dangerBorder: string;
  // Unified screen-friendly mappings
  primary: string;
  primaryDark: string;
  primaryLight: string;
  primaryText: string;
  pearlWhite: string;
  crystalWhite: string;
  warmIvory: string;
  softPearl: string;
  softPeach: string;
  warmPeach: string;
  champagne: string;
  mutedGold: string;
  paleBlue: string;
  crystalBlue: string;
  softLavender: string;
  lavenderMist: string;
  softEmerald: string;
  lavenderSoft: string;
  lavenderLight: string;
  softSky: string;
  peachPale: string;
  peachSoft: string;
  warmOrange: string;
  warmOrangeDeep: string;
  emeraldRoyal: string;
  emeraldForest: string;
  emeraldMidnight: string;
  emeraldSoft: string;
  mutedEmerald: string;
  mintPale: string;
  goldChampagne: string;
  goldRoyal: string;
  goldSoft: string;
  goldMetallic: string;
  softCloud: string;
  purple: string;
  purpleLight: string;
  amber: string;
  amberLight: string;
  amberBorder: string;
  navBg: string;
  shadowColor: string;
  sheetScrim: string;
  // Stitch Warm Pearl & Deep Indigo tokens
  inkPrimary: string;
  inkPrimaryContainer: string;
  inkOnPrimaryContainer: string;
  terracotta: string;
  warmApricot: string;
  paleRose: string;
  iceBlue: string;
  warmTangerine: string;
  mutedChampagne: string;
  primary99: string;
  secondary95: string;
  success: string;
  successContainer: string;
  onSuccessContainer: string;
  outlineVariant: string;
  surfaceContainerLow: string;
}

/**
 * NOORFLOW — "BLUSH ROSE PEARL LIQUID GLASS"
 * Matches the Stitch Blush Rose Pearl design system: #FFF5F8 canvas, radial rose/blush/lavender-pink
 * atmosphere, #B83B66 Rose Berry primary accents, #24191B Deep Plum-Ink text, #8E4B63 Mauve Berry highlights,
 * #8B4F83 Orchid Purple indicators, #F3DDE1 Muted Blush brand badge, and #1F6E4C Success.
 */
export const LIGHT_THEME: NoorTheme = {
  isDark: false,
  bgGradient: ['#FFF5F8', '#FFF0F4', '#FFF5F8'],
  meshBase: ['#FFF5F8', '#FFF5F8'],
  meshPeach: '#FFECEF',
  meshLavender: '#FFEBF7',
  meshBlue: '#FFF0F2',
  heroGradient: [
    'rgba(255, 255, 255, 0.72)',
    'rgba(255, 236, 239, 0.56)',
    'rgba(252, 214, 228, 0.44)',
  ],
  headerBg: 'rgba(255, 248, 251, 0.78)',
  surface: 'rgba(255, 255, 255, 0.64)',
  surfaceOpaque: 'rgba(255, 250, 252, 0.96)',
  surfaceSoft: 'rgba(255, 246, 250, 0.56)',
  surfaceHighlight: 'rgba(255, 236, 239, 0.88)',
  surfaceClear: 'rgba(255, 248, 251, 0.58)',
  surfaceLuminous: 'rgba(255, 235, 247, 0.72)',
  border: 'rgba(255, 255, 255, 0.88)',
  borderStrong: 'rgba(184, 59, 102, 0.22)',
  borderBottomEdge: 'rgba(221, 191, 197, 0.55)',
  glassRim: 'rgba(255, 255, 255, 0.94)',
  glassSpecular: 'rgba(255, 255, 255, 0.56)',
  glassInnerShadow: 'rgba(126, 14, 62, 0.08)',
  text: '#24191B',
  textPrimary: '#24191B',
  textSecondary: '#564146',
  textMuted: '#897176',
  emerald: '#B83B66',
  emeraldDeep: '#B83B66',
  emeraldText: '#B83B66',
  emeraldTint: 'rgba(255, 236, 239, 0.88)',
  emeraldGradient: ['#C94973', '#B83B66'],
  emeraldGlassGradient: ['#B83B66', '#98214E'],
  gold: '#C94973',
  goldEnd: '#8E4B63',
  goldGradient: ['#C94973', '#B83B66'],
  goldText: '#8E4B63',
  goldTint: 'rgba(255, 217, 227, 0.88)',
  danger: '#BA1A1A',
  dangerTint: '#FFDAD6',
  dangerLight: '#FFDAD6',
  dangerBorder: 'rgba(186, 26, 26, 0.24)',
  // Screen-friendly aliases
  primary: '#B83B66',
  primaryDark: '#98214E',
  primaryLight: 'rgba(255, 236, 239, 0.88)',
  primaryText: '#FFFFFF',
  pearlWhite: '#FFFFFF',
  crystalWhite: '#FFFFFF',
  warmIvory: '#FFF5F8',
  softPearl: 'rgba(255, 248, 251, 0.72)',
  softPeach: '#FFECEF',
  warmPeach: '#FFF5F8',
  champagne: '#F3DDE1',
  mutedGold: '#8E4B63',
  paleBlue: '#FFF0F2',
  crystalBlue: '#FFF0F2',
  softLavender: '#FFEBF7',
  lavenderMist: '#FFEBF7',
  softEmerald: '#DFF3EA',
  lavenderSoft: '#FFD7F4',
  lavenderLight: 'rgba(255, 235, 247, 0.85)',
  softSky: '#FADBE0',
  peachPale: 'rgba(255, 236, 239, 0.82)',
  peachSoft: '#FFD9E3',
  warmOrange: '#C94973',
  warmOrangeDeep: '#8E4B63',
  emeraldRoyal: '#24191B',
  emeraldForest: '#1F6E4C',
  emeraldMidnight: '#24191B',
  emeraldSoft: '#DFF3EA',
  mutedEmerald: '#1F6E4C',
  mintPale: '#DFF3EA',
  goldChampagne: '#F3DDE1',
  goldRoyal: '#8E4B63',
  goldSoft: 'rgba(255, 248, 236, 0.92)',
  goldMetallic: '#8E4B63',
  softCloud: '#FFF0F2',
  purple: '#8B4F83',
  purpleLight: 'rgba(255, 215, 244, 0.78)',
  amber: '#8E4B63',
  amberLight: 'rgba(255, 236, 240, 0.88)',
  amberBorder: 'rgba(255, 255, 255, 0.92)',
  navBg: 'rgba(255, 248, 251, 0.82)',
  shadowColor: '#7E0E3E',
  sheetScrim: 'rgba(36, 25, 27, 0.34)',
  inkPrimary: '#24191B',
  inkPrimaryContainer: '#3A2D30',
  inkOnPrimaryContainer: '#FFECEF',
  terracotta: '#8E4B63',
  warmApricot: '#FFF5F8',
  paleRose: '#FFD9E0',
  iceBlue: '#FFF0F2',
  warmTangerine: '#C94973',
  mutedChampagne: '#F3DDE1',
  primary99: '#FFF5F8',
  secondary95: '#FFECF0',
  success: '#1F6E4C',
  successContainer: '#DFF3EA',
  onSuccessContainer: '#134731',
  outlineVariant: '#DDBFC5',
  surfaceContainerLow: '#FFF0F2',
};

export const DARK_THEME: NoorTheme = {
  isDark: true,
  bgGradient: ['#0B1026', '#111836', '#0D2234'],
  meshBase: ['#0B1026', '#0B1026'],
  meshPeach: '#281E47',
  meshLavender: '#171F4A',
  meshBlue: '#0D343E',
  heroGradient: [
    'rgba(255, 255, 255, 0.12)',
    'rgba(40, 30, 71, 0.42)',
    'rgba(13, 52, 62, 0.45)',
  ],
  headerBg: 'rgba(11, 16, 38, 0.72)',
  surface: 'rgba(255, 255, 255, 0.09)',
  surfaceOpaque: 'rgba(17, 24, 54, 0.94)',
  surfaceSoft: 'rgba(255, 255, 255, 0.08)',
  surfaceHighlight: 'rgba(203, 213, 225, 0.22)',
  surfaceClear: 'rgba(255, 255, 255, 0.08)',
  surfaceLuminous: 'rgba(255, 255, 255, 0.12)',
  border: 'rgba(255, 255, 255, 0.16)',
  borderStrong: 'rgba(203, 213, 225, 0.36)',
  borderBottomEdge: 'rgba(255, 255, 255, 0.14)',
  glassRim: 'rgba(255, 255, 255, 0.20)',
  glassSpecular: 'rgba(255, 255, 255, 0.12)',
  glassInnerShadow: 'rgba(0, 0, 0, 0.35)',
  text: '#F4F6FF',
  textPrimary: '#F4F6FF',
  textSecondary: '#B7BEDD',
  textMuted: '#8B95C0',
  emerald: '#CBD5E1',
  emeraldDeep: '#F1F5F9',
  emeraldText: '#E2E8F0',
  emeraldTint: 'rgba(203, 213, 225, 0.22)',
  emeraldGradient: ['#CBD5E1', '#64748B'],
  emeraldGlassGradient: ['rgba(100, 116, 139, 0.92)', 'rgba(71, 85, 105, 0.94)'],
  gold: '#FFD36B',
  goldEnd: '#E9A93A',
  goldGradient: ['#F5C451', '#E9A93A'],
  goldText: '#F5C451',
  goldTint: 'rgba(245, 196, 81, 0.16)',
  danger: '#FCA5A5',
  dangerTint: 'rgba(180, 35, 24, 0.26)',
  dangerLight: 'rgba(180, 35, 24, 0.24)',
  dangerBorder: 'rgba(252, 165, 165, 0.32)',
  primary: '#CBD5E1',
  primaryDark: '#F1F5F9',
  primaryLight: 'rgba(203, 213, 225, 0.22)',
  primaryText: '#1E293B',
  pearlWhite: '#F4F6FF',
  crystalWhite: '#FFFFFF',
  warmIvory: '#111836',
  softPearl: 'rgba(255, 255, 255, 0.09)',
  softPeach: 'rgba(40, 30, 71, 0.42)',
  warmPeach: '#F5C451',
  champagne: '#F5C451',
  mutedGold: '#E9A93A',
  paleBlue: 'rgba(13, 52, 62, 0.40)',
  crystalBlue: 'rgba(23, 31, 74, 0.45)',
  softLavender: 'rgba(40, 30, 71, 0.40)',
  lavenderMist: 'rgba(255, 255, 255, 0.08)',
  softEmerald: 'rgba(203, 213, 225, 0.20)',
  lavenderSoft: 'rgba(23, 31, 74, 0.52)',
  lavenderLight: 'rgba(40, 30, 71, 0.45)',
  softSky: 'rgba(13, 52, 62, 0.42)',
  peachPale: 'rgba(40, 30, 71, 0.38)',
  peachSoft: '#E9A93A',
  warmOrange: '#F5C451',
  warmOrangeDeep: '#F5C451',
  emeraldRoyal: '#CBD5E1',
  emeraldForest: '#94A3B8',
  emeraldMidnight: '#0B1026',
  emeraldSoft: 'rgba(203, 213, 225, 0.20)',
  mutedEmerald: '#CBD5E1',
  mintPale: 'rgba(203, 213, 225, 0.20)',
  goldChampagne: '#F5C451',
  goldRoyal: '#E9A93A',
  goldSoft: 'rgba(245, 196, 81, 0.18)',
  goldMetallic: '#F5C451',
  softCloud: '#171F4A',
  purple: '#B7BEDD',
  purpleLight: 'rgba(255, 255, 255, 0.10)',
  amber: '#F5C451',
  amberLight: 'rgba(245, 196, 81, 0.16)',
  amberBorder: 'rgba(245, 196, 81, 0.34)',
  navBg: 'rgba(11, 16, 38, 0.78)',
  shadowColor: '#000000',
  sheetScrim: 'rgba(11, 16, 38, 0.48)',
  inkPrimary: '#E9E8F7',
  inkPrimaryContainer: '#323D52',
  inkOnPrimaryContainer: '#E9E8F7',
  terracotta: '#F19A59',
  warmApricot: '#5A3618',
  paleRose: 'rgba(243, 229, 232, 0.14)',
  iceBlue: 'rgba(227, 238, 249, 0.14)',
  warmTangerine: '#F19A59',
  mutedChampagne: '#323D52',
  primary99: '#1C2331',
  secondary95: 'rgba(241, 154, 89, 0.18)',
  success: '#79DB8D',
  successContainer: '#1F6E4C',
  onSuccessContainer: '#DFF3EA',
  outlineVariant: '#354054',
  surfaceContainerLow: '#1C2331',
};
