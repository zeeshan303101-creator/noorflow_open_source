import React, { memo, useEffect, useId, useRef, useState } from 'react';
import { Animated, AppState, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { resolveAvatar } from '../data/mockData';
import { useReducedMotion } from '../utils/motion';

export interface OrbitRingPalette {
  tip: string;
  bright: string;
  mid: string;
  tail: string;
  base: string;
}

const GOLD_CRESCENT_PALETTE: OrbitRingPalette = {
  tip: '#FEF9C3',
  bright: '#FEF08A',
  mid: '#FBBF24',
  tail: '#D97706',
  base: '#F59E0B',
};

/**
 * Distinct razor-thin, shiny jewel/metallic rotating ring palette for each
 * seasonal Grandmaster+ / 15-day trial avatar.
 */
export const SEASONAL_RING_PALETTES: Record<string, OrbitRingPalette> = {
  season_prayer_beads: {
    tip: '#FFF7ED',
    bright: '#FDBA74',
    mid: '#F97316',
    tail: '#C2410C',
    base: '#EA580C',
  },
  season_prophets_mosque: {
    tip: '#F8FAFC',
    bright: '#CBD5E1',
    mid: '#64748B',
    tail: '#334155',
    base: '#94A3B8',
  },
  season_moroccan_tea: {
    tip: '#FEFCE8',
    bright: '#FDE047',
    mid: '#F59E0B',
    tail: '#B45309',
    base: '#FBBF24',
  },
  season_minaret: {
    tip: '#EFF6FF',
    bright: '#93C5FD',
    mid: '#3B82F6',
    tail: '#1D4ED8',
    base: '#60A5FA',
  },
  season_al_oud: {
    tip: '#FFF1F2',
    bright: '#FDA4AF',
    mid: '#F43F5E',
    tail: '#BE123C',
    base: '#FB7185',
  },
  season_islamic_calligraphy: {
    tip: '#FFFFFF',
    bright: '#FEF08A',
    mid: '#EAB308',
    tail: '#A16207',
    base: '#FACC15',
  },
  season_arabic_sweets: {
    tip: '#FDF2F8',
    bright: '#F9A8D4',
    mid: '#EC4899',
    tail: '#9D174D',
    base: '#F472B6',
  },
  season_wudu_fountain: {
    tip: '#ECFEFF',
    bright: '#67E8F9',
    mid: '#06B6D4',
    tail: '#0E7490',
    base: '#22D3EE',
  },
  season_olive_branch: {
    tip: '#F7FEE7',
    bright: '#BEF264',
    mid: '#84CC16',
    tail: '#4D7C0F',
    base: '#A3E635',
  },
  season_khanjar: {
    tip: '#F5F3FF',
    bright: '#C4B5FD',
    mid: '#8B5CF6',
    tail: '#5B21B6',
    base: '#A78BFA',
  },
  season_alhambra_court: {
    tip: '#F0FDFA',
    bright: '#5EEAD4',
    mid: '#14B8A6',
    tail: '#0F766E',
    base: '#2DD4BF',
  },
  season_astrolabe: {
    tip: '#FFFFFF',
    bright: '#F8FAFC',
    mid: '#CBD5E1',
    tail: '#475569',
    base: '#94A3B8',
  },
  season_ramadan_drum: {
    tip: '#EEF2FF',
    bright: '#A5B4FC',
    mid: '#6366F1',
    tail: '#3730A3',
    base: '#818CF8',
  },
  season_figs_fruits: {
    tip: '#FDF4FF',
    bright: '#F0ABFC',
    mid: '#D946EF',
    tail: '#86198F',
    base: '#E879F9',
  },
  season_souk_bazaar: {
    tip: '#FEF2F2',
    bright: '#FCA5A5',
    mid: '#EF4444',
    tail: '#991B1B',
    base: '#F87171',
  },
};

interface AvatarBadgeProps {
  emblemId?: string;
  size?: number;
  goldRing?: boolean;
  /** Pass user's current 2-month season tierIndex (auto re-locks expired seasonal avatars). */
  seasonTierIndex?: number;
  /** Timestamp when user's 15-day free avatar trial started. */
  trialStartedAt?: number;
  nowMs?: number;
  /** Used inside avatar gallery cards to render locked/preview rings cleanly. */
  ignoreSeasonLock?: boolean;
  /** Suppresses rotating seasonal ring on locked cards until earned. */
  disableFlame?: boolean;
  /** Full unlock override for authorized Admin account. */
  allowAdminUnlock?: boolean;
  /** Pauses orbital ring animation when offscreen or inactive. */
  active?: boolean;
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = memo(({
  emblemId,
  size = 36,
  goldRing = false,
  seasonTierIndex,
  trialStartedAt,
  nowMs,
  ignoreSeasonLock = false,
  disableFlame = false,
  allowAdminUnlock = false,
  active = true,
}) => {
  const reactUid = useId().replace(/:/g, '_');
  const reducedMotion = useReducedMotion();
  const [isForeground, setIsForeground] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setIsForeground(state === 'active');
    });
    return () => sub.remove();
  }, []);
  const avatar = resolveAvatar(
    emblemId,
    ignoreSeasonLock ? undefined : seasonTierIndex,
    trialStartedAt,
    nowMs,
    allowAdminUnlock
  );

  const hasSeasonalRing = Boolean(avatar.isSeasonalFlame && !disableFlame);
  const hasRotatingRing = hasSeasonalRing || goldRing;
  const activePalette = hasSeasonalRing
    ? SEASONAL_RING_PALETTES[avatar.id] ?? GOLD_CRESCENT_PALETTE
    : GOLD_CRESCENT_PALETTE;

  const orbitProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!hasRotatingRing || !active || !isForeground || reducedMotion) {
      orbitProgress.setValue(0);
      return;
    }
    orbitProgress.setValue(0);
    const orbitLoop = Animated.loop(
      Animated.timing(orbitProgress, {
        toValue: 1,
        duration: hasSeasonalRing ? 2250 : 2400,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    orbitLoop.start();
    return () => orbitLoop.stop();
  }, [active, hasRotatingRing, hasSeasonalRing, isForeground, orbitProgress, reducedMotion]);

  const orbitRotate = orbitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // Razor-thin, crisp orbital stroke (~1.7px visual thickness) with zero blurry halo
  const orbitDim = size + 5;
  const targetPxStroke = hasSeasonalRing ? 1.75 : 2.1;
  const orbitStrokeW = Number(((targetPxStroke / Math.max(24, orbitDim)) * 100).toFixed(2));
  const shimmerStrokeW = Number((orbitStrokeW * 0.56).toFixed(2));
  const gradMainId = `ring_main_${reactUid}`;
  const gradShineId = `ring_shine_${reactUid}`;

  const showGoldTrim = goldRing;
  const trimBorderW = showGoldTrim ? 1.5 : 0;
  const innerSize = showGoldTrim ? Math.max(14, size - trimBorderW * 2) : size;

  return (
    <View style={[styles.host, { width: size, height: size }]}>
      <View
        style={[
          styles.wrap,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: avatar.bg,
          },
          showGoldTrim && {
            borderWidth: trimBorderW,
            borderColor: '#F59E0B',
          },
        ]}
      >
        <Image
          source={avatar.image}
          style={{
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          }}
          resizeMode="cover"
        />
      </View>

      {hasRotatingRing && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.orbitLayer,
            {
              width: orbitDim,
              height: orbitDim,
              transform: [{ rotate: orbitRotate }],
            },
          ]}
        >
          <Svg width={orbitDim} height={orbitDim} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id={gradMainId} x1="50%" y1="0%" x2="10%" y2="95%">
                <Stop offset="0%" stopColor={activePalette.tip} stopOpacity="1" />
                <Stop offset="26%" stopColor={activePalette.bright} stopOpacity="0.98" />
                <Stop offset="68%" stopColor={activePalette.mid} stopOpacity="0.88" />
                <Stop offset="100%" stopColor={activePalette.tail} stopOpacity="0.12" />
              </LinearGradient>
              <LinearGradient id={gradShineId} x1="50%" y1="3%" x2="90%" y2="35%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
                <Stop offset="65%" stopColor={activePalette.tip} stopOpacity="0.55" />
                <Stop offset="100%" stopColor={activePalette.bright} stopOpacity="0" />
              </LinearGradient>
            </Defs>

            {/* Hairline metallic track */}
            <Circle
              cx="50"
              cy="50"
              r="47.2"
              stroke={activePalette.base}
              strokeOpacity={0.28}
              strokeWidth={shimmerStrokeW}
              fill="none"
            />

            {/* Crisp primary rotating crescent arc */}
            <Path
              d="M 50 2.8 A 47.2 47.2 0 1 1 8.2 71.8"
              stroke={`url(#${gradMainId})`}
              strokeWidth={orbitStrokeW}
              strokeLinecap="round"
              fill="none"
            />

            {/* Sharp leading chrome/specular highlight sweep */}
            <Path
              d="M 50 2.8 A 47.2 47.2 0 0 1 92.6 29.5"
              stroke={`url(#${gradShineId})`}
              strokeWidth={shimmerStrokeW}
              strokeLinecap="round"
              fill="none"
            />

            {/* Pinpoint specular glint dot at comet head */}
            <Circle
              cx="50"
              cy="2.8"
              r={Math.max(1.75, orbitStrokeW * 0.58)}
              fill={activePalette.tip}
            />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  host: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  orbitLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrap: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
