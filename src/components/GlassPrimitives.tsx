import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  PanResponder,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  GLASS_LEVELS,
  isLegacyAndroidBlurFallback,
  NoorTheme,
  RADII,
  SPACING,
  TYPOGRAPHY,
} from '../theme/theme';
import {
  MOTION,
  triggerLightHaptic,
  triggerSuccessHaptic,
  useReducedMotion,
} from '../utils/motion';

/* ============================================================================
 * BUTTONS: primary (emerald gradient), secondary (white glass), danger, disabled
 * ============================================================================ */
export type GlassButtonVariant = 'primary' | 'secondary' | 'danger' | 'disabled';

interface GlassButtonProps {
  theme: NoorTheme;
  label: string;
  loadingLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  variant?: GlassButtonVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

export const GlassButton: React.FC<GlassButtonProps> = React.memo(
  ({
    theme,
    label,
    loadingLabel = 'Saving…',
    loading = false,
    disabled = false,
    variant = 'primary',
    icon,
    onPress,
    style,
  }) => {
    const reducedMotion = useReducedMotion();
    const scale = useRef(new Animated.Value(1)).current;
    const highlightAnim = useRef(new Animated.Value(0)).current;
    const isDisabled = disabled || loading || variant === 'disabled';

    const onPressIn = () => {
      if (isDisabled || reducedMotion) return;
      Animated.parallel([
        Animated.timing(scale, {
          toValue: 0.97,
          duration: MOTION.pressInMs,
          useNativeDriver: true,
        }),
        Animated.timing(highlightAnim, {
          toValue: 1,
          duration: MOTION.pressInMs,
          useNativeDriver: true,
        }),
      ]).start();
    };

    const onPressOut = () => {
      if (isDisabled || reducedMotion) return;
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          speed: 32,
          bounciness: 4,
          useNativeDriver: true,
        }),
        Animated.timing(highlightAnim, {
          toValue: 0,
          duration: 140,
          useNativeDriver: true,
        }),
      ]).start();
    };

    const effectiveVariant = isDisabled ? 'disabled' : variant;
    const textColor =
      effectiveVariant === 'primary'
        ? '#FFFFFF'
        : effectiveVariant === 'danger'
          ? theme.danger
          : effectiveVariant === 'disabled'
            ? theme.textMuted
            : theme.textPrimary;

    return (
      <Animated.View style={[style, { transform: [{ scale }] }]}>
        <Pressable
          onPress={() => {
            if (isDisabled) return;
            triggerLightHaptic();
            onPress();
          }}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          disabled={isDisabled}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          accessibilityRole="button"
          style={[
            styles.btnBase,
            effectiveVariant === 'secondary' && {
              backgroundColor: theme.isDark
                ? 'rgba(255, 255, 255, 0.10)'
                : isLegacyAndroidBlurFallback
                  ? 'rgba(255, 255, 255, 0.92)'
                  : 'rgba(255, 255, 255, 0.70)',
              borderColor: theme.isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.94)',
              shadowColor: '#7E0E3E',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.09,
              shadowRadius: 12,
            },
            effectiveVariant === 'danger' && {
              backgroundColor: theme.dangerTint,
              borderColor: theme.dangerBorder,
            },
            effectiveVariant === 'disabled' && {
              backgroundColor: theme.isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.34)',
              borderColor: theme.border,
              opacity: 0.72,
            },
            effectiveVariant === 'primary' && {
              borderColor: 'rgba(255, 255, 255, 0.36)',
              shadowColor: '#7E0E3E',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.18,
              shadowRadius: 16,
            },
          ]}
        >
          {effectiveVariant === 'primary' && (
            <>
              <LinearGradient
                pointerEvents="none"
                colors={theme.emeraldGlassGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <LinearGradient
                pointerEvents="none"
                colors={['rgba(255, 255, 255, 0.28)', 'rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0)']}
                locations={[0, 0.40, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </>
          )}
          {effectiveVariant === 'secondary' && (
            <LinearGradient
              pointerEvents="none"
              colors={[
                theme.isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.42)',
                'rgba(255, 255, 255, 0)',
              ]}
              locations={[0, 0.48]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          )}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 10,
              right: 10,
              height: 1,
              backgroundColor:
                effectiveVariant === 'primary'
                  ? 'rgba(255, 255, 255, 0.56)'
                  : 'rgba(255, 255, 255, 0.78)',
            }}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: '#FFFFFF',
                opacity: highlightAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 0.18],
                }),
              },
            ]}
          />
          {loading ? (
            <ActivityIndicator size="small" color={textColor} />
          ) : icon ? (
            <Ionicons name={icon} size={17} color={textColor} />
          ) : null}
          <Text style={[styles.btnText, { color: textColor }]} numberOfLines={1}>
            {loading ? loadingLabel : label}
          </Text>
        </Pressable>
      </Animated.View>
    );
  }
);

/* ============================================================================
 * CHIP (Pill-shaped)
 * ============================================================================ */
interface GlassChipProps {
  theme: NoorTheme;
  label: string;
  tone?: 'neutral' | 'emerald' | 'gold' | 'danger' | 'success';
  icon?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const GlassChip: React.FC<GlassChipProps> = React.memo(
  ({ theme, label, tone = 'neutral', icon, onPress, style }) => {
    const isMint = tone === 'emerald';
    const isGold = tone === 'gold';
    const isSuccess = tone === 'success';
    const bg =
      isSuccess
        ? theme.successContainer
        : isMint
          ? theme.isDark
            ? 'rgba(203, 213, 225, 0.22)'
            : 'rgba(255, 255, 255, 0.54)'
          : isGold
            ? theme.isDark
              ? 'rgba(241, 154, 89, 0.18)'
              : '#FFD9E3'
            : tone === 'danger'
              ? theme.dangerTint
              : 'rgba(255, 255, 255, 0.50)';
    const border =
      isSuccess
        ? theme.isDark
          ? 'rgba(121, 219, 141, 0.36)'
          : 'rgba(31, 110, 76, 0.20)'
        : isMint || isGold
          ? theme.isDark
            ? 'rgba(255, 255, 255, 0.36)'
            : 'rgba(255, 255, 255, 0.94)'
          : tone === 'danger'
            ? theme.dangerBorder
            : theme.border;
    const fg =
      isSuccess
        ? theme.onSuccessContainer
        : isMint
          ? theme.emeraldDeep
          : isGold
            ? theme.isDark
              ? theme.goldText
              : '#3A061E'
            : tone === 'danger'
              ? theme.danger
              : theme.textPrimary;

    const body = (
      <View
        style={[
          styles.chip,
          {
            backgroundColor: bg,
            borderColor: border,
            overflow: 'hidden',
            ...(isMint
              ? {
                  shadowColor: theme.isDark ? '#64748B' : '#7E0E3E',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: theme.isDark ? 0.16 : 0.10,
                  shadowRadius: 18,
                }
              : isGold
                ? {
                    shadowColor: theme.isDark ? '#E9A93A' : '#8E4B63',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.16,
                    shadowRadius: 14,
                  }
                : null),
          },
          style,
        ]}
      >
        {icon && <Ionicons name={icon} size={13} color={fg} />}
        <Text style={[styles.chipText, { color: fg }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    );

    if (onPress) {
      return (
        <TouchableOpacity onPress={onPress} activeOpacity={0.78} style={{ minHeight: 36, justifyContent: 'center' }}>
          {body}
        </TouchableOpacity>
      );
    }
    return body;
  }
);

/* ============================================================================
 * SEGMENTED CONTROL
 * ============================================================================ */
export interface SegmentOption<T extends string> {
  key: T;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

export function SegmentedControl<T extends string>({
  theme,
  options,
  value,
  onChange,
  style,
}: {
  theme: NoorTheme;
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = React.useState(0);
  const count = Math.max(1, options.length);
  const activeIdx = Math.max(0, options.findIndex((o) => o.key === value));
  const innerWidth = Math.max(0, trackWidth - 8);
  const slotWidth = innerWidth / count;
  const slideX = useRef(new Animated.Value(0)).current;
  const didInitRef = useRef(false);

  useEffect(() => {
    if (slotWidth <= 0) return;
    const target = activeIdx * slotWidth;
    if (reducedMotion || !didInitRef.current) {
      didInitRef.current = true;
      slideX.setValue(target);
      return;
    }
    Animated.timing(slideX, {
      toValue: target,
      duration: MOTION.tabSlideMs,
      easing: MOTION.easeOutCubic,
      useNativeDriver: true,
    }).start();
  }, [activeIdx, reducedMotion, slideX, slotWidth]);

  return (
    <View
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - trackWidth) > 0.5) setTrackWidth(w);
      }}
      style={[
        styles.segTrack,
        {
          backgroundColor: theme.isDark
            ? GLASS_LEVELS.G2.fillDark
            : isLegacyAndroidBlurFallback
              ? GLASS_LEVELS.G2.fillLightFallback
              : 'rgba(255, 255, 255, 0.46)',
          borderColor: theme.isDark ? GLASS_LEVELS.G2.borderDark : 'rgba(255, 255, 255, 0.94)',
        },
        style,
      ]}
    >
      {slotWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.segSlider,
            {
              width: slotWidth,
              backgroundColor: theme.isDark ? 'rgba(203, 213, 225, 0.22)' : 'rgba(255, 255, 255, 0.88)',
              borderColor: theme.isDark ? 'rgba(226, 232, 240, 0.48)' : '#FFFFFF',
              transform: [{ translateX: slideX }],
            },
          ]}
        >
          <LinearGradient
            colors={[
              theme.isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.60)',
              'rgba(255, 255, 255, 0)',
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
      {options.map((opt) => {
        const active = opt.key === value;
        const activeFg = theme.isDark ? '#E2E8F0' : theme.emeraldDeep;
        return (
          <TouchableOpacity
            key={opt.key}
            style={styles.segBtn}
            onPress={() => onChange(opt.key)}
            activeOpacity={0.8}
          >
            {opt.icon && (
              <Ionicons
                name={opt.icon}
                size={15}
                color={active ? activeFg : theme.textSecondary}
              />
            )}
            <Text
              style={[
                styles.segText,
                { color: active ? activeFg : theme.textSecondary },
              ]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/* ============================================================================
 * SECTION HEADER
 * ============================================================================ */
export const SectionHeader: React.FC<{
  theme: NoorTheme;
  title: string;
  overline?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}> = React.memo(({ theme, title, overline, actionLabel, onAction, style }) => (
  <View style={[styles.secRow, style]}>
    <View style={{ flex: 1 }}>
      {overline ? (
        <Text style={[TYPOGRAPHY.overline, { color: theme.emeraldText, marginBottom: 2 }]}>
          {overline.toUpperCase()}
        </Text>
      ) : null}
      <Text style={[TYPOGRAPHY.section, { color: theme.textPrimary }]} numberOfLines={1}>
        {title}
      </Text>
    </View>
    {actionLabel && onAction ? (
      <TouchableOpacity onPress={onAction} hitSlop={8} style={{ minHeight: 40, justifyContent: 'center' }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: theme.emeraldText }}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
));

/* ============================================================================
 * LIST ROW (Neu-tile icon, title + inline badge pill, one-line subtitle, chevron)
 * ============================================================================ */
export const ListRow: React.FC<{
  theme: NoorTheme;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  title: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: 'success' | 'lavender' | 'secondary' | 'danger' | 'primary';
  danger?: boolean;
  compact?: boolean;
  tintedDangerRow?: boolean;
  onPress?: () => void;
  rightSlot?: React.ReactNode;
}> = React.memo(({
  theme,
  icon,
  iconColor,
  title,
  subtitle,
  badge,
  badgeTone = 'secondary',
  danger,
  compact = false,
  tintedDangerRow = false,
  onPress,
  rightSlot,
}) => {
  const accent = iconColor ?? (danger ? theme.danger : theme.emeraldText);
  const tileBg = theme.isDark
    ? danger
      ? theme.dangerTint
      : 'rgba(255, 255, 255, 0.11)'
    : 'rgba(255, 255, 255, 0.80)';
  const pillColors =
    badgeTone === 'success'
      ? { bg: theme.successContainer, fg: theme.onSuccessContainer }
      : badgeTone === 'lavender'
        ? { bg: theme.lavenderMist, fg: theme.isDark ? theme.textPrimary : theme.primary }
        : badgeTone === 'danger'
          ? { bg: theme.dangerTint, fg: theme.isDark ? theme.danger : '#93000A' }
          : badgeTone === 'primary'
            ? { bg: theme.primaryLight, fg: theme.textPrimary }
            : { bg: theme.isDark ? theme.secondary95 : '#FFD9E3', fg: theme.isDark ? theme.goldText : '#3A061E' };

  const content = (
    <View
      style={[
        styles.listRow,
        compact && styles.listRowCompact,
        tintedDangerRow && danger && {
          backgroundColor: theme.isDark ? theme.dangerTint : 'rgba(255, 218, 214, 0.40)',
          borderRadius: 12,
          borderWidth: 1,
          borderColor: theme.isDark ? 'rgba(252, 165, 165, 0.30)' : 'rgba(255, 255, 255, 0.86)',
          paddingHorizontal: 10,
        },
      ]}
    >
      <View
        style={[
          styles.listIconTile,
          compact && styles.listIconTileCompact,
          {
            backgroundColor: tileBg,
            borderWidth: 1,
            borderColor: theme.isDark ? 'rgba(255, 255, 255, 0.20)' : '#FFFFFF',
            shadowColor: theme.isDark ? '#000' : '#7E0E3E',
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: theme.isDark ? 0.2 : 0.08,
            shadowRadius: 8,
          },
        ]}
      >
        <Ionicons name={icon} size={compact ? 16 : 19} color={accent} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text
            style={[
              styles.listTitle,
              compact && styles.listTitleCompact,
              { color: danger ? theme.danger : theme.textPrimary },
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {badge ? (
            <View
              style={{
                backgroundColor: pillColors.bg,
                paddingHorizontal: 8,
                paddingVertical: 1.5,
                borderRadius: 999,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: pillColors.fg, fontVariant: ['tabular-nums'] }}>
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        {subtitle ? (
          <Text
            style={[
              TYPOGRAPHY.caption,
              compact && { fontSize: 11 },
              { color: theme.textSecondary, marginTop: compact ? 1 : 2 },
            ]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightSlot ?? (
        <Ionicons
          name="chevron-forward"
          size={compact ? 16 : 18}
          color={danger ? theme.danger : theme.textSecondary}
        />
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.76}
        style={{ minHeight: compact ? 42 : 48, justifyContent: 'center' }}
      >
        {content}
      </TouchableOpacity>
    );
  }
  return content;
});

/* ============================================================================
 * PROGRESS TRACK WITH MILESTONE DOTS (Animated width)
 * ============================================================================ */
export const ProgressTrack: React.FC<{
  theme: NoorTheme;
  progress: number; // 0..1
  steps?: number;
  completedSteps?: number;
  tone?: 'emerald' | 'gold';
}> = React.memo(({ theme, progress, steps = 0, completedSteps = 0, tone = 'gold' }) => {
  const clamped = Math.max(0, Math.min(1, progress));
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const progressAnim = useRef(new Animated.Value(clamped)).current;

  useEffect(() => {
    if (reducedMotion) {
      progressAnim.setValue(clamped);
      return;
    }
    Animated.spring(progressAnim, {
      toValue: clamped,
      stiffness: 220,
      damping: 26,
      mass: 0.9,
      useNativeDriver: true,
    }).start();
  }, [clamped, progressAnim, reducedMotion]);

  const gradColors = tone === 'gold' ? theme.goldGradient : theme.emeraldGradient;
  const fillTranslateX =
    trackWidth > 0
      ? progressAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [-trackWidth, 0],
        })
      : 0;

  return (
    <View style={{ gap: 10 }}>
      <View
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 0 && w !== trackWidth) setTrackWidth(w);
        }}
        style={[
          styles.track,
          {
            backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255, 255, 255, 0.35)',
            borderColor: theme.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255, 255, 255, 0.65)',
            borderWidth: 0.5,
          },
        ]}
      >
        <Animated.View
          style={{
            height: '100%',
            width: '100%',
            borderRadius: 999,
            overflow: 'hidden',
            opacity: trackWidth > 0 ? 1 : 0,
            transform: [{ translateX: fillTranslateX }],
          }}
        >
          <LinearGradient
            colors={gradColors}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
      {steps > 0 && (
        <View style={styles.dotsRow}>
          {Array.from({ length: steps }).map((_, i) => {
            const active = i < completedSteps;
            const activeBg =
              tone === 'gold'
                ? theme.isDark
                  ? 'rgba(255, 211, 107, 0.26)'
                  : theme.goldTint
                : theme.emeraldTint;
            const inactiveBg = theme.isDark
              ? 'rgba(255, 255, 255, 0.10)'
              : 'rgba(255, 255, 255, 0.34)';
            const activeBorder =
              tone === 'gold'
                ? theme.isDark
                  ? 'rgba(255, 211, 107, 0.65)'
                  : '#FFFFFF'
                : theme.isDark
                  ? 'rgba(203, 213, 225, 0.60)'
                  : '#FFFFFF';
            const inactiveBorder = theme.isDark
              ? 'rgba(255, 255, 255, 0.20)'
              : 'rgba(255, 255, 255, 0.85)';
            const activeTxt =
              tone === 'gold' ? theme.goldText : theme.emeraldDeep;
            return (
              <View
                key={i}
                style={[
                  styles.dot,
                  {
                    backgroundColor: active ? activeBg : inactiveBg,
                    borderColor: active ? activeBorder : inactiveBorder,
                    borderWidth: active ? 1.5 : 1,
                    shadowColor: active
                      ? tone === 'gold'
                        ? theme.isDark ? '#E9A93A' : '#8E4B63'
                        : theme.isDark ? '#64748B' : '#B83B66'
                      : 'transparent',
                    shadowOffset: { width: 0, height: 3 },
                    shadowOpacity: active ? 0.22 : 0,
                    shadowRadius: 8,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dotTxt,
                    TYPOGRAPHY.tabular,
                    { color: active ? activeTxt : theme.textSecondary },
                  ]}
                >
                  {i + 1}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
});

/* ============================================================================
 * BOTTOM SHEET (G3 Blur backdrop + 32dp top radius + drag handle + drag dismiss)
 * ============================================================================ */
export const BottomSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  theme: NoorTheme;
  title?: string;
  children: React.ReactNode;
}> = React.memo(({ visible, onClose, theme, title, children }) => {
  const reducedMotion = useReducedMotion();
  const translateY = useRef(new Animated.Value(300)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      translateY.setValue(0);
      opacity.setValue(1);
      return;
    }
    translateY.setValue(240);
    opacity.setValue(0);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        damping: 22,
        stiffness: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, reducedMotion, translateY, visible]);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gs) => gs.dy > 8,
      onPanResponderMove: (_, gs) => {
        if (gs.dy > 0) translateY.setValue(gs.dy);
      },
      onPanResponderRelease: (_, gs) => {
        if (gs.dy > 90 || gs.vy > 0.8) {
          onClose();
        } else {
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
        }
      },
    })
  ).current;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.modalWrap}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
          <Pressable style={[styles.dimBackdrop, { backgroundColor: theme.sheetScrim }]} onPress={onClose} />
        </Animated.View>

        <Animated.View
          {...pan.panHandlers}
          style={[
            styles.sheetContainer,
            {
              overflow: 'hidden',
              backgroundColor: theme.isDark
                ? GLASS_LEVELS.G3.fillDark
                : GLASS_LEVELS.G3.fillLightFallback,
              borderColor: theme.isDark ? GLASS_LEVELS.G3.borderDark : GLASS_LEVELS.G3.borderLight,
              transform: [{ translateY }],
            },
          ]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={[
              theme.isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.42)',
              'rgba(255, 255, 255, 0)',
            ]}
            locations={[0, 0.42]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 22,
              right: 22,
              height: 1.5,
              backgroundColor: theme.isDark ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.92)',
            }}
          />
          <View
            style={[
              styles.dragHandle,
              {
                backgroundColor: theme.isDark
                  ? 'rgba(255, 255, 255, 0.28)'
                  : 'rgba(137, 113, 118, 0.34)',
              },
            ]}
          />
          <View style={styles.sheetHeader}>
            <Text style={[TYPOGRAPHY.section, { color: theme.textPrimary, flex: 1 }]} numberOfLines={1}>
              {title || ''}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeCircle,
                {
                  backgroundColor: theme.isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.42)',
                  borderColor: theme.isDark ? 'rgba(255, 255, 255, 0.24)' : '#FFFFFF',
                },
              ]}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={18} color={theme.textPrimary} />
            </TouchableOpacity>
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
});

/* ============================================================================
 * CENTER DIALOG (240ms fade + scale 0.94 -> 1 + optional emerald success check)
 * ============================================================================ */
export const CenterDialog: React.FC<{
  visible: boolean;
  onClose: () => void;
  theme: NoorTheme;
  successCheck?: boolean;
  children: React.ReactNode;
}> = React.memo(({ visible, onClose, theme, successCheck, children }) => {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    if (!visible) return;
    if (successCheck) triggerSuccessHaptic();
    if (reducedMotion) {
      opacity.setValue(1);
      scale.setValue(1);
      return;
    }
    opacity.setValue(0);
    scale.setValue(0.94);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: MOTION.dialogInMs,
        easing: MOTION.easeOutCubic,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: MOTION.dialogInMs,
        easing: MOTION.easeOutCubic,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, reducedMotion, scale, successCheck, visible]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.centerModalWrap}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
          <Pressable style={[styles.dimBackdrop, { backgroundColor: theme.sheetScrim }]} onPress={onClose} />
        </Animated.View>
        <Animated.View
          style={[
            styles.dialogCard,
            {
              overflow: 'hidden',
              backgroundColor: theme.isDark
                ? GLASS_LEVELS.G3.fillDark
                : GLASS_LEVELS.G3.fillLightFallback,
              borderColor: theme.isDark ? GLASS_LEVELS.G3.borderDark : GLASS_LEVELS.G3.borderLight,
              opacity,
              transform: [{ scale }],
            },
          ]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={[
              theme.isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.42)',
              'rgba(255, 255, 255, 0)',
            ]}
            locations={[0, 0.45]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {successCheck && (
            <LinearGradient
              colors={theme.emeraldGradient}
              style={styles.successCheckCircle}
            >
              <Ionicons name="checkmark" size={26} color={theme.primaryText} />
            </LinearGradient>
          )}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
});

/* ============================================================================
 * STICKY ACTION BAR, TOAST, EMPTY STATE, SKELETON LOADER
 * ============================================================================ */
export const StickyActionBar: React.FC<{
  theme: NoorTheme;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = React.memo(({ theme, children, style }) => (
  <View
    style={[
      styles.stickyBar,
      {
        backgroundColor: theme.isDark ? GLASS_LEVELS.G2.fillDark : GLASS_LEVELS.G2.fillLight,
        borderTopColor: theme.isDark ? GLASS_LEVELS.G2.borderDark : GLASS_LEVELS.G2.borderLight,
      },
      style,
    ]}
  >
    {children}
  </View>
));

export const GlassToast: React.FC<{
  theme: NoorTheme;
  message: string;
  tone?: 'emerald' | 'danger' | 'neutral';
}> = React.memo(({ theme, message, tone = 'emerald' }) => (
  <View
    style={[
      styles.toast,
      {
        backgroundColor:
          tone === 'danger'
            ? theme.dangerTint
            : tone === 'emerald'
              ? theme.emeraldTint
              : GLASS_LEVELS.G3.fillLight,
        borderColor:
          tone === 'danger' ? theme.dangerBorder : tone === 'emerald' ? theme.borderStrong : theme.border,
      },
    ]}
  >
    <Ionicons
      name={tone === 'danger' ? 'alert-circle-outline' : 'checkmark-circle'}
      size={17}
      color={tone === 'danger' ? theme.danger : theme.emeraldText}
    />
    <Text
      style={{
        fontSize: 13,
        fontWeight: '600',
        color: tone === 'danger' ? theme.danger : theme.textPrimary,
        flexShrink: 1,
      }}
      numberOfLines={2}
    >
      {message}
    </Text>
  </View>
));

export const EmptyState: React.FC<{
  theme: NoorTheme;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
}> = React.memo(({ theme, icon, title, subtitle }) => (
  <View style={styles.emptyBox}>
    <View style={[styles.emptyIcon, { backgroundColor: theme.emeraldTint }]}>
      <Ionicons name={icon} size={22} color={theme.emeraldText} />
    </View>
    <Text style={[TYPOGRAPHY.cardTitle, { color: theme.textPrimary, textAlign: 'center' }]}>{title}</Text>
    <Text style={[TYPOGRAPHY.caption, { color: theme.textSecondary, textAlign: 'center', marginTop: 4 }]}>
      {subtitle}
    </Text>
  </View>
));

export const SkeletonLoader: React.FC<{
  theme: NoorTheme;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}> = React.memo(({ theme, height = 56, radius = RADII.card, style }) => {
  const reducedMotion = useReducedMotion();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.78, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reducedMotion]);

  return (
    <Animated.View
      style={[
        {
          height,
          borderRadius: radius,
          backgroundColor: theme.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.60)',
          borderWidth: 1,
          borderColor: theme.border,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
});

const styles = StyleSheet.create({
  btnBase: {
    minHeight: 46,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  btnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  chip: {
    borderRadius: RADII.chip,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  segTrack: {
    position: 'relative',
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  segSlider: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.09,
    shadowRadius: 12,
    elevation: 0,
  },
  segBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  segText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  secRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  listRowCompact: {
    gap: 10,
    paddingVertical: 5,
  },
  listIconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listIconTileCompact: {
    width: 30,
    height: 30,
    borderRadius: 9,
  },
  listTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  listTitleCompact: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  track: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotTxt: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dimBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(36, 25, 27, 0.34)',
  },
  sheetContainer: {
    borderTopLeftRadius: RADII.sheetTop,
    borderTopRightRadius: RADII.sheetTop,
    borderWidth: 1.5,
    paddingHorizontal: SPACING.lg,
    paddingTop: 10,
    paddingBottom: SPACING.xxl,
    maxHeight: '88%',
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(137, 113, 118, 0.34)',
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  closeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerModalWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: RADII.hero,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
  },
  successCheckCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  stickyBar: {
    borderTopWidth: 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  toast: {
    borderRadius: RADII.button,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emptyBox: {
    padding: SPACING.xxl,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
});
