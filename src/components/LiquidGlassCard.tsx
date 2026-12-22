import React, { useId, useRef, useState } from 'react';
import { Animated, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Svg, { Defs, LinearGradient as SvgGrad, Path, Rect, Stop } from 'react-native-svg';
import {
  GLASS_LEVELS,
  isLegacyAndroidBlurFallback,
  NoorTheme,
  RADII,
} from '../theme/theme';
import type { BlurTargetRef } from '../context/GlassBlurContext';
import { useGlassBlurTarget } from '../context/GlassBlurContext';
import { MOTION, triggerLightHaptic, useReducedMotion } from '../utils/motion';

export type GlassLevel = 'G1' | 'G2' | 'G3';
export type GlassTint = 'none' | 'peach' | 'lavender' | 'mint' | 'gold' | 'emeraldGold' | 'danger';

export type LiquidGlassVariant =
  | 'warmPearl'
  | 'crystal'
  | 'clear'
  | 'active'
  | 'floating'
  | 'pearl'
  | 'luminous'
  | 'peach'
  | 'mint'
  | 'emerald'
  | 'inset'
  | 'standard'
  | 'premium';

export type ActiveGlassAccent = 'emerald' | 'peach' | 'champagne' | 'crystal';

export interface GlassMaterialSpec {
  transparencyRange: string;
  blurRule: string;
  edgeHighlight: string;
  shadowRule: string;
  fallback: string;
}

export const GLASS_MATERIAL_SPECS: Record<
  'warmPearl' | 'crystal' | 'clear' | 'active' | 'floating',
  GlassMaterialSpec
> = {
  warmPearl: {
    transparencyRange: '55% white fill (#FFFFFF @ 0.55) over Dawn Sky mesh',
    blurRule: 'G1 translucent pearl fill (no live BlurView inside long lists for 120fps scroll)',
    edgeHighlight: 'Top-left 45%->0% diagonal highlight + 1dp inner top light + 80% white border',
    shadowRule: 'y=8, blur=24, #3B3F7A at 8%',
    fallback: '92% white fill on legacy Android (< API 31)',
  },
  crystal: {
    transparencyRange: '55% white fill with cool crystal/lavender edge reflection',
    blurRule: 'G1 translucent glass for crisp stat/menu cards',
    edgeHighlight: 'Top-left 45%->0% diagonal highlight + 1dp 80% white border',
    shadowRule: 'y=8, blur=24, #3B3F7A at 8%',
    fallback: '92% white fill on legacy Android (< API 31)',
  },
  clear: {
    transparencyRange: '44%–55% lightweight white glass for chips & icon buttons',
    blurRule: 'Translucent glass fill with 80% white hairline border',
    edgeHighlight: '1dp white specular top rim',
    shadowRule: 'Minimal ambient lift',
    fallback: '90% white fill on legacy Android',
  },
  active: {
    transparencyRange: 'Emerald tint (#DDF5EC) or Gold honour tint (#F5C451 @ 18%) over pearl',
    blurRule: 'G1 active highlight surface with single accent rule',
    edgeHighlight: '1dp luminous top highlight + tinted hairline border',
    shadowRule: 'y=8, blur=24, #3B3F7A at 8%',
    fallback: 'Crisp high-contrast emerald/gold tint on opaque fallback',
  },
  floating: {
    transparencyRange: '68% white fill (#FFFFFF @ 0.68) for G2 / 82% for G3',
    blurRule: 'Live BlurView (blur=28 G2 / 36 G3) on header, bottom nav & sheets only',
    edgeHighlight: '1dp white 90%–100% specular rim + 45% diagonal reflection',
    shadowRule: 'y=10 blur=30 (12%) / y=20 blur=50 (18%) #3B3F7A',
    fallback: '92% solid white fallback on Android API < 31',
  },
};

export type GlassSurfaceVariant =
  | 'warmPearl'
  | 'crystal'
  | 'clear'
  | 'active'
  | 'floating'
  | 'pearl'
  | 'luminous'
  | 'inset'
  | 'emeraldTint'
  | 'peachTint'
  | 'champagneTint'
  | 'lavender'
  | 'successTint'
  | 'neuControl'
  | 'neuTile'
  | 'equipped';

export function getGlassSurfaceStyle(
  theme: NoorTheme,
  variant: GlassSurfaceVariant = 'warmPearl'
): ViewStyle {
  if (theme.isDark) {
    switch (variant) {
      case 'clear':
      case 'inset':
        return {
          backgroundColor: 'rgba(255, 255, 255, 0.08)',
          borderColor: 'rgba(255, 255, 255, 0.16)',
        };
      case 'neuControl':
      case 'neuTile':
        return {
          backgroundColor: 'rgba(255, 255, 255, 0.11)',
          borderColor: 'rgba(255, 255, 255, 0.20)',
        };
      case 'floating':
        return {
          backgroundColor: 'rgba(255, 255, 255, 0.12)',
          borderColor: 'rgba(255, 255, 255, 0.18)',
        };
      case 'active':
      case 'emeraldTint':
        return {
          backgroundColor: 'rgba(203, 213, 225, 0.22)',
          borderColor: 'rgba(226, 232, 240, 0.45)',
        };
      case 'successTint':
        return {
          backgroundColor: 'rgba(31, 110, 76, 0.28)',
          borderColor: 'rgba(121, 219, 141, 0.35)',
        };
      case 'champagneTint':
      case 'peachTint':
      case 'equipped':
        return {
          backgroundColor: 'rgba(241, 154, 89, 0.18)',
          borderColor: 'rgba(241, 154, 89, 0.38)',
        };
      case 'crystal':
      case 'luminous':
        return {
          backgroundColor: 'rgba(255, 255, 255, 0.11)',
          borderColor: 'rgba(255, 255, 255, 0.16)',
        };
      default:
        return {
          backgroundColor: 'rgba(255, 255, 255, 0.09)',
          borderColor: 'rgba(255, 255, 255, 0.16)',
        };
    }
  }

  switch (variant) {
    case 'clear':
    case 'inset':
      return {
        backgroundColor: isLegacyAndroidBlurFallback ? 'rgba(255, 248, 251, 0.92)' : 'rgba(255, 248, 251, 0.56)',
        borderColor: 'rgba(255, 255, 255, 0.86)',
        shadowColor: '#7E0E3E',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.07,
        shadowRadius: 16,
      };
    case 'neuControl':
      return {
        backgroundColor: isLegacyAndroidBlurFallback ? 'rgba(255, 248, 251, 0.94)' : 'rgba(255, 248, 251, 0.76)',
        borderColor: 'rgba(252, 226, 236, 0.90)',
        shadowColor: '#7E0E3E',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.07,
        shadowRadius: 12,
      };
    case 'neuTile':
      return {
        backgroundColor: isLegacyAndroidBlurFallback ? 'rgba(253, 238, 244, 0.96)' : '#FDEEF4',
        borderColor: 'rgba(255, 255, 255, 0.92)',
        shadowColor: '#7E0E3E',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.07,
        shadowRadius: 10,
      };
    case 'floating':
      return {
        backgroundColor: isLegacyAndroidBlurFallback ? 'rgba(255, 248, 251, 0.95)' : 'rgba(255, 248, 251, 0.80)',
        borderColor: 'rgba(255, 255, 255, 0.92)',
      };
    case 'active':
    case 'emeraldTint':
      return {
        backgroundColor: 'rgba(255, 236, 239, 0.88)',
        borderColor: 'rgba(184, 59, 102, 0.22)',
        shadowColor: '#B83B66',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.10,
        shadowRadius: 16,
      };
    case 'successTint':
      return {
        backgroundColor: 'rgba(223, 243, 234, 0.82)',
        borderColor: 'rgba(31, 110, 76, 0.25)',
        shadowColor: '#1F6E4C',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      };
    case 'champagneTint':
    case 'peachTint':
      return {
        backgroundColor: 'rgba(255, 236, 240, 0.88)',
        borderColor: 'rgba(255, 255, 255, 0.92)',
        shadowColor: '#8E4B63',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.10,
        shadowRadius: 16,
      };
    case 'equipped':
      return {
        backgroundColor: 'rgba(255, 230, 240, 0.78)',
        borderColor: 'rgba(255, 232, 242, 0.92)',
        shadowColor: '#B83B66',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.12,
        shadowRadius: 22,
      };
    case 'lavender':
      return {
        backgroundColor: 'rgba(255, 215, 244, 0.68)',
        borderColor: '#FFFFFF',
        shadowColor: '#8B4F83',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.09,
        shadowRadius: 16,
      };
    default: // 'warmPearl' / 'pearl' / 'crystal' / 'luminous'
      return {
        backgroundColor: isLegacyAndroidBlurFallback ? 'rgba(255, 248, 251, 0.94)' : 'rgba(255, 255, 255, 0.64)',
        borderColor: 'rgba(255, 255, 255, 0.88)',
        shadowColor: '#7E0E3E',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.08,
        shadowRadius: 24,
      };
  }
}

interface BaseGlassProps {
  theme: NoorTheme;
  level?: GlassLevel;
  tint?: GlassTint;
  variant?: LiquidGlassVariant;
  accent?: ActiveGlassAccent;
  radius?: number;
  blurTarget?: BlurTargetRef;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  onPress?: () => void;
  disabled?: boolean;
  haptic?: boolean;
  children: React.ReactNode;
}

function resolveTintOverlay(isDark: boolean, tint: GlassTint): string | null {
  if (tint === 'none' || tint === 'emeraldGold') return null;
  if (isDark) {
    switch (tint) {
      case 'peach':
        return 'rgba(255, 201, 168, 0.16)';
      case 'lavender':
        return 'rgba(207, 198, 255, 0.18)';
      case 'mint':
        return 'rgba(203, 213, 225, 0.20)';
      case 'gold':
        return 'rgba(255, 211, 107, 0.18)';
      case 'danger':
        return 'rgba(180, 35, 24, 0.22)';
    }
  }
  switch (tint) {
    case 'peach':
      return 'rgba(255, 236, 239, 0.44)';
    case 'lavender':
      return 'rgba(255, 215, 244, 0.36)';
    case 'mint':
      return 'rgba(255, 236, 239, 0.40)';
    case 'gold':
      return 'rgba(254, 240, 214, 0.48)';
    case 'danger':
      return 'rgba(255, 218, 214, 0.46)';
  }
}

export const GlassCard: React.FC<BaseGlassProps> = React.memo(
  ({
    theme,
    level,
    tint,
    variant = 'warmPearl',
    accent = 'emerald',
    radius = RADII.card,
    blurTarget: explicitBlurTarget,
    style,
    contentStyle,
    onPress,
    disabled = false,
    haptic = false,
    children,
  }) => {
    const contextBlurTarget = useGlassBlurTarget();
    const effectiveBlurTarget = explicitBlurTarget ?? contextBlurTarget;
    const reducedMotion = useReducedMotion();
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const pressBrighten = useRef(new Animated.Value(0)).current;
    const [cardSize, setCardSize] = useState({ w: 0, h: 0 });
    const gradId = useId().replace(/:/g, '_');

    const handlePressIn = () => {
      if (!onPress || disabled || reducedMotion) return;
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: 0.97,
          duration: MOTION.pressInMs,
          useNativeDriver: true,
        }),
        Animated.timing(pressBrighten, {
          toValue: 1,
          duration: MOTION.pressInMs,
          useNativeDriver: true,
        }),
      ]).start();
    };

    const handlePressOut = () => {
      if (!onPress || disabled || reducedMotion) return;
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          speed: 32,
          bounciness: 4,
          useNativeDriver: true,
        }),
        Animated.timing(pressBrighten, {
          toValue: 0,
          duration: 140,
          useNativeDriver: true,
        }),
      ]).start();
    };

    const handlePress = () => {
      if (!onPress || disabled) return;
      if (haptic) triggerLightHaptic();
      onPress();
    };

    // Derive G1/G2/G3 level and tint from explicit props or legacy variant
    const resolvedLevel: GlassLevel = level ?? (variant === 'floating' ? 'G2' : 'G1');
    const resolvedTint: GlassTint =
      tint ??
      (variant === 'emerald' || variant === 'mint'
        ? 'mint'
        : variant === 'peach'
          ? 'peach'
          : variant === 'active'
            ? accent === 'champagne'
              ? 'gold'
              : accent === 'peach'
                ? 'peach'
                : accent === 'emerald'
                  ? 'mint'
                  : 'lavender'
            : 'none');

    const spec = GLASS_LEVELS[resolvedLevel];
    const isSolidEmerald = variant === 'emerald';
    const isClearOnly = variant === 'clear' || variant === 'inset';
    // Only use live native BlurView on G2 / G3 surfaces (keeps budget <= 3-4 layers & 120fps scrolling)
    const shouldLiveBlur =
      !isSolidEmerald &&
      !isLegacyAndroidBlurFallback &&
      (resolvedLevel === 'G2' || resolvedLevel === 'G3') &&
      Boolean(effectiveBlurTarget);

    const baseFill = isSolidEmerald
      ? 'transparent'
      : theme.isDark
        ? spec.fillDark
        : isLegacyAndroidBlurFallback
          ? spec.fillLightFallback
          : isClearOnly
            ? 'rgba(255, 255, 255, 0.28)'
            : spec.fillLight;

    const tintFill = isSolidEmerald ? null : resolveTintOverlay(theme.isDark, resolvedTint);
    const isEmeraldGoldTint = !isSolidEmerald && resolvedTint === 'emeraldGold';
    const isTintedGlow =
      resolvedTint === 'mint' || resolvedTint === 'gold' || resolvedTint === 'lavender' || resolvedTint === 'emeraldGold';
    const borderColor = isSolidEmerald
      ? 'rgba(255, 255, 255, 0.45)'
      : resolvedTint === 'danger'
        ? theme.dangerBorder
        : resolvedTint !== 'none'
          ? '#FFFFFF'
          : theme.isDark
            ? spec.borderDark
            : spec.borderLight;

    const shadowColor =
      resolvedTint === 'mint' || resolvedTint === 'emeraldGold'
        ? '#B83B66'
        : resolvedTint === 'gold' || resolvedTint === 'peach'
          ? '#8E4B63'
          : spec.shadowColor;
    const shadowOpacity =
      isClearOnly
        ? 0.08
        : isTintedGlow
          ? 0.14
          : theme.isDark
            ? spec.shadowOpacityDark
            : spec.shadowOpacityLight;
    const shadowRadius = isTintedGlow ? 20 : spec.shadowRadius;

    const needHeroSvgRim = resolvedLevel === 'G2' && !isSolidEmerald && !isClearOnly;
    const hasSvgBorder = needHeroSvgRim && cardSize.w > 2 && cardSize.h > 2;
    const isHero = resolvedLevel === 'G2';
    const inner = (
      <View
        onLayout={
          needHeroSvgRim
            ? (e) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                if (Math.abs(w - cardSize.w) > 1 || Math.abs(h - cardSize.h) > 1) {
                  setCardSize({ w, h });
                }
              }
            : undefined
        }
        style={[
          styles.cardBase,
          {
            borderRadius: radius,
            backgroundColor: baseFill,
            borderColor: hasSvgBorder ? 'transparent' : borderColor,
            borderWidth: hasSvgBorder ? 0 : 1,
            shadowColor,
            shadowOffset: { width: 0, height: isTintedGlow ? 8 : spec.shadowOffsetY },
            shadowOpacity,
            shadowRadius,
          },
          contentStyle,
        ]}
      >
        {/* Solid Emerald Action Hero when variant="emerald" */}
        {isSolidEmerald && (
          <LinearGradient
            pointerEvents="none"
            colors={theme.emeraldGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}

        {/* Live hardware BlurView ONLY for G2/G3 (Header, BottomNav, Hero Cards, Sheets, Dialogs) */}
        {shouldLiveBlur && effectiveBlurTarget && (
          <BlurView
            blurTarget={effectiveBlurTarget}
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={spec.blur}
            blurReductionFactor={4}
            tint={theme.isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}

        {/* White 40-45% luminous base layer on tinted glass */}
        {(shouldLiveBlur || tintFill || isEmeraldGoldTint) && !theme.isDark && (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor:
                  resolvedTint === 'gold'
                    ? 'rgba(255, 255, 255, 0.40)'
                    : tintFill || isEmeraldGoldTint
                      ? 'rgba(255, 255, 255, 0.45)'
                      : baseFill,
              },
            ]}
          />
        )}

        {/* Faint coloured inner refraction glow matching Stitch Rose Pearl .glass-primary */}
        {!isSolidEmerald && !isClearOnly && !theme.isDark && (
          <LinearGradient
            pointerEvents="none"
            colors={[
              resolvedTint === 'gold'
                ? 'rgba(254, 240, 214, 0.38)'
                : resolvedTint === 'peach'
                  ? 'rgba(255, 236, 239, 0.38)'
                  : resolvedTint === 'mint'
                    ? 'rgba(255, 236, 239, 0.32)'
                    : 'rgba(255, 255, 255, 0.36)',
              'rgba(255, 255, 255, 0.08)',
              resolvedTint === 'gold'
                ? 'rgba(255, 248, 236, 0.26)'
                : resolvedTint === 'peach'
                  ? 'rgba(252, 214, 228, 0.24)'
                  : 'rgba(255, 240, 246, 0.26)',
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}

        {/* Optional soft Rose Pearl Glow glass tint */}
        {isEmeraldGoldTint && (
          <LinearGradient
            pointerEvents="none"
            colors={
              theme.isDark
                ? ['rgba(203, 213, 225, 0.20)', 'rgba(255, 255, 255, 0.04)', 'rgba(255, 211, 107, 0.18)']
                : ['rgba(255, 255, 255, 0.36)', 'rgba(255, 236, 239, 0.22)', 'rgba(252, 214, 228, 0.28)']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}

        {/* Optional subtle hero/card tint (#7FE3C0 / #FFD36B / #CFC6FF at 25%) */}
        {tintFill && (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: tintFill }]}
          />
        )}

        {/* Faint diagonal sheen (white 35% -> 0%) over top 40% of card */}
        {!isSolidEmerald && (
          <LinearGradient
            pointerEvents="none"
            colors={[
              theme.isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.38)',
              theme.isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(255, 255, 255, 0.04)',
              'rgba(255, 255, 255, 0)',
            ]}
            locations={[0, 0.40, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}

        {/* Subtle bottom inner shadow for glass thickness */}
        {!isSolidEmerald && !isClearOnly && (
          <LinearGradient
            pointerEvents="none"
            colors={[
              'rgba(126, 14, 62, 0)',
              theme.isDark ? 'rgba(0, 0, 0, 0.24)' : 'rgba(126, 14, 62, 0.06)',
            ]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.innerBottomShadow}
          />
        )}

        {/* 1.5dp diagonal specular rim for G2 hero surfaces (G1 cards use crisp native border + 1dp top catchlight to minimize GPU overdraw) */}
        {hasSvgBorder ? (
          <Svg
            pointerEvents="none"
            width={cardSize.w}
            height={cardSize.h}
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <SvgGrad id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={theme.isDark ? 0.48 : 1} />
                <Stop offset="50%" stopColor="#FFFFFF" stopOpacity={theme.isDark ? 0.16 : 0.42} />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={theme.isDark ? 0.05 : 0.1} />
              </SvgGrad>
            </Defs>
            <Rect
              x={0.75}
              y={0.75}
              width={Math.max(1, cardSize.w - 1.5)}
              height={Math.max(1, cardSize.h - 1.5)}
              rx={radius}
              ry={radius}
              stroke={`url(#${gradId})`}
              strokeWidth={1.5}
              fill="none"
            />
            {cardSize.w > radius * 2 && (
              <Path
                d={`M ${radius} 1.5 Q ${cardSize.w / 2} 0.4 ${cardSize.w - radius} 1.5`}
                stroke="#FFFFFF"
                strokeOpacity={theme.isDark ? 0.34 : 0.92}
                strokeWidth={1.2}
                fill="none"
              />
            )}
          </Svg>
        ) : !isSolidEmerald && !isClearOnly ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: radius * 0.65,
              right: radius * 0.65,
              height: 1.2,
              backgroundColor: theme.isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.88)',
            }}
          />
        ) : null}

        {/* Press-in surface & rim brighten */}
        {onPress && (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: '#FFFFFF',
                borderRadius: radius,
                opacity: pressBrighten.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 0.16],
                }),
              },
            ]}
          />
        )}

        {children}
      </View>
    );

    const heroGlowStyle = isHero
      ? {
          shadowColor: theme.isDark ? '#94A3B8' : '#7E0E3E',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: theme.isDark ? 0.22 : 0.09,
          shadowRadius: 28,
        }
      : undefined;

    if (onPress) {
      return (
        <Animated.View style={[styles.fullWidthWrap, heroGlowStyle, style, { transform: [{ scale: scaleAnim }] }]}>
          <Pressable
            onPress={handlePress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={disabled}
            accessibilityRole="button"
            style={styles.pressableStretch}
          >
            {inner}
          </Pressable>
        </Animated.View>
      );
    }

    return <View style={[styles.fullWidthWrap, heroGlowStyle, style]}>{inner}</View>;
  }
);

export const LiquidGlassCard = GlassCard;

const styles = StyleSheet.create({
  fullWidthWrap: {
    alignSelf: 'stretch',
  },
  pressableStretch: {
    width: '100%',
  },
  cardBase: {
    width: '100%',
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 0,
  },
  innerTopLight: {
    position: 'absolute',
    top: 0,
    left: 1,
    right: 1,
    height: 1,
  },
  innerBottomShadow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 10,
  },
});
