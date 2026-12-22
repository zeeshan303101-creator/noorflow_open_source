import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { useReducedMotion } from '../utils/motion';

interface RankTierBadgeProps {
  tierIndex: number;
  size?: number;
  showAura?: boolean;
  active?: boolean;
}

interface TierVisualConfig {
  kind: 'shield-diamond' | 'shield-crown' | 'gem-diamond' | 'shield-star';
  primaryTop: string;
  primaryBottom: string;
  borderTop: string;
  borderBottom: string;
  innerFill: string;
  innerStroke: string;
  auraColor: string;
  accentColor: string;
  wingStyle: 'none' | 'small' | 'medium' | 'grand' | 'orbital';
  wingColor: string;
}

function getTierVisualConfig(tierIndex: number): TierVisualConfig {
  // Bronze I..III (0..2)
  if (tierIndex <= 2) {
    return {
      kind: 'shield-diamond',
      primaryTop: '#C5793E',
      primaryBottom: '#85461B',
      borderTop: '#DF9B62',
      borderBottom: '#693412',
      innerFill: '#F7E1C4',
      innerStroke: '#E3B986',
      auraColor: '#D97706',
      accentColor: '#FDE68A',
      wingStyle: 'none',
      wingColor: '#D97706',
    };
  }
  // Silver I..III (3..5)
  if (tierIndex <= 5) {
    return {
      kind: 'shield-diamond',
      primaryTop: '#CCD6E4',
      primaryBottom: '#8999AE',
      borderTop: '#E5ECF4',
      borderBottom: '#66758A',
      innerFill: '#FFFFFF',
      innerStroke: '#C8D3E2',
      auraColor: '#94A3B8',
      accentColor: '#F8FAFC',
      wingStyle: 'none',
      wingColor: '#94A3B8',
    };
  }
  // Gold I..IV (6..9)
  if (tierIndex <= 9) {
    return {
      kind: 'shield-crown',
      primaryTop: '#FBBF24',
      primaryBottom: '#C76F04',
      borderTop: '#FDE68A',
      borderBottom: '#B45309',
      innerFill: '#FFFBEB',
      innerStroke: '#FDE68A',
      auraColor: '#FBBF24',
      accentColor: '#FEF08A',
      wingStyle: 'none',
      wingColor: '#FBBF24',
    };
  }
  // Diamond I..IV (10..13)
  if (tierIndex <= 13) {
    return {
      kind: 'gem-diamond',
      primaryTop: '#60A5FA',
      primaryBottom: '#3B42E6',
      borderTop: '#93C5FD',
      borderBottom: '#3730A3',
      innerFill: '#EFF6FF',
      innerStroke: '#BFDBFE',
      auraColor: '#38BDF8',
      accentColor: '#BAE6FD',
      wingStyle: 'none',
      wingColor: '#60A5FA',
    };
  }
  // Heroic (14)
  if (tierIndex === 14) {
    return {
      kind: 'shield-star',
      primaryTop: '#F87171',
      primaryBottom: '#B91C1C',
      borderTop: '#FCA5A5',
      borderBottom: '#991B1B',
      innerFill: '#FDE047',
      innerStroke: '#F59E0B',
      auraColor: '#EF4444',
      accentColor: '#FDE047',
      wingStyle: 'small',
      wingColor: '#F87171',
    };
  }
  // Master (15)
  if (tierIndex === 15) {
    return {
      kind: 'shield-star',
      primaryTop: '#A855F7',
      primaryBottom: '#6D28D9',
      borderTop: '#D8B4FE',
      borderBottom: '#5B21B6',
      innerFill: '#FDE047',
      innerStroke: '#F59E0B',
      auraColor: '#A855F7',
      accentColor: '#FDE047',
      wingStyle: 'medium',
      wingColor: '#C084FC',
    };
  }
  // Grandmaster I..III (16..18)
  if (tierIndex <= 18) {
    return {
      kind: 'shield-star',
      primaryTop: '#FB923C',
      primaryBottom: '#C2410C',
      borderTop: '#38BDF8',
      borderBottom: '#0284C7',
      innerFill: '#FFFFFF',
      innerStroke: '#FDE68A',
      auraColor: '#F59E0B',
      accentColor: '#38BDF8',
      wingStyle: 'medium',
      wingColor: '#38BDF8',
    };
  }
  // Ace I..II (19..20)
  if (tierIndex <= 20) {
    return {
      kind: 'shield-star',
      primaryTop: '#475569',
      primaryBottom: '#1E293B',
      borderTop: '#FDE047',
      borderBottom: '#D97706',
      innerFill: '#FDE047',
      innerStroke: '#F59E0B',
      auraColor: '#64748B',
      accentColor: '#FDE047',
      wingStyle: 'grand',
      wingColor: '#FBBF24',
    };
  }
  // Conqueror (21)
  if (tierIndex === 21) {
    return {
      kind: 'shield-star',
      primaryTop: '#FB7185',
      primaryBottom: '#BE123C',
      borderTop: '#FDA4AF',
      borderBottom: '#9F1239',
      innerFill: '#FFFFFF',
      innerStroke: '#FFE4E6',
      auraColor: '#F43F5E',
      accentColor: '#FDA4AF',
      wingStyle: 'grand',
      wingColor: '#FB7185',
    };
  }
  // Ultra Conqueror (22)
  if (tierIndex === 22) {
    return {
      kind: 'shield-star',
      primaryTop: '#1F2937',
      primaryBottom: '#030712',
      borderTop: '#FDE047',
      borderBottom: '#CA8A04',
      innerFill: '#FACC15',
      innerStroke: '#FEF08A',
      auraColor: '#F59E0B',
      accentColor: '#FDE047',
      wingStyle: 'grand',
      wingColor: '#FACC15',
    };
  }
  // Unbelievable (23)
  return {
    kind: 'shield-star',
    primaryTop: '#1E293B',
    primaryBottom: '#020617',
    borderTop: '#FBBF24',
    borderBottom: '#B45309',
    innerFill: '#FFFFFF',
    innerStroke: '#BAE6FD',
    auraColor: '#38BDF8',
    accentColor: '#67E8F9',
    wingStyle: 'orbital',
    wingColor: '#38BDF8',
  };
}

interface AnimationProfile {
  durationMs: number;
  maxScale: number;
  floatPx: number;
  tiltDeg: number;
  auraBaseOpacity: number;
  auraPeakOpacity: number;
  sparkleCount: number;
  orbitDurationMs: number;
  hasPulseRing: boolean;
  pulseRingMaxScale: number;
}

/** Scales animation intensity monotonically as tierIndex climbs from Bronze I (0) to Unbelievable (23). */
function getAnimationProfile(tierIndex: number): AnimationProfile {
  const clamped = Math.max(0, Math.min(23, tierIndex));
  const progress = clamped / 23; // 0.0 -> 1.0

  // Smooth progression across all 24 ranks, with milestone steps per league
  const durationMs = Math.round(2800 - progress * 2080); // 2800ms -> 720ms
  const maxScale = 1.015 + progress * 0.095; // 1.015 -> 1.11
  const floatPx = clamped < 6 ? 0 : clamped < 10 ? 0.8 + (clamped - 6) * 0.25 : 1.6 + ((clamped - 10) / 13) * 3.8;
  const tiltDeg = clamped < 10 ? 0 : clamped < 16 ? 1.2 : 1.5 + ((clamped - 16) / 7) * 2.5;
  const auraBaseOpacity = 0.14 + progress * 0.28;
  const auraPeakOpacity = 0.28 + progress * 0.56;

  let sparkleCount = 0;
  if (clamped >= 10 && clamped <= 13) sparkleCount = 1;
  else if (clamped >= 14 && clamped <= 15) sparkleCount = 2;
  else if (clamped >= 16 && clamped <= 19) sparkleCount = 3;
  else if (clamped >= 20 && clamped <= 22) sparkleCount = 4;
  else if (clamped >= 23) sparkleCount = 5;

  const orbitDurationMs = Math.round(6200 - progress * 4000); // 6200ms -> 2200ms
  const hasPulseRing = clamped >= 14;
  const pulseRingMaxScale = clamped >= 23 ? 1.42 : clamped >= 19 ? 1.32 : 1.22;

  return {
    durationMs,
    maxScale,
    floatPx,
    tiltDeg,
    auraBaseOpacity,
    auraPeakOpacity,
    sparkleCount,
    orbitDurationMs,
    hasPulseRing,
    pulseRingMaxScale,
  };
}

const SPARKLE_POSITIONS = [
  { x: 50, y: 6 },
  { x: 92, y: 42 },
  { x: 10, y: 62 },
  { x: 86, y: 78 },
  { x: 22, y: 18 },
];

export const RankTierBadge: React.FC<RankTierBadgeProps> = ({
  tierIndex,
  size = 38,
  showAura = true,
  active = true,
}) => {
  const cfg = useMemo(() => getTierVisualConfig(tierIndex), [tierIndex]);
  const anim = useMemo(() => getAnimationProfile(tierIndex), [tierIndex]);
  const reducedMotion = useReducedMotion();
  const [isForeground, setIsForeground] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setIsForeground(state === 'active');
    });
    return () => sub.remove();
  }, []);

  const pulse = useRef(new Animated.Value(0)).current;
  const orbit = useRef(new Animated.Value(0)).current;
  const shockwave = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active || !isForeground || reducedMotion) {
      pulse.setValue(0);
      orbit.setValue(0);
      shockwave.setValue(0);
      return;
    }
    pulse.setValue(0);
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: Math.round(anim.durationMs / 2),
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: Math.round(anim.durationMs / 2),
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    let orbitLoop: Animated.CompositeAnimation | null = null;
    if (anim.sparkleCount > 0) {
      orbit.setValue(0);
      orbitLoop = Animated.loop(
        Animated.timing(orbit, {
          toValue: 1,
          duration: anim.orbitDurationMs,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );
      orbitLoop.start();
    }

    let waveLoop: Animated.CompositeAnimation | null = null;
    if (anim.hasPulseRing) {
      shockwave.setValue(0);
      waveLoop = Animated.loop(
        Animated.timing(shockwave, {
          toValue: 1,
          duration: Math.max(950, anim.durationMs + 150),
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        })
      );
      waveLoop.start();
    }

    return () => {
      pulseLoop.stop();
      orbitLoop?.stop();
      waveLoop?.stop();
    };
  }, [
    active,
    isForeground,
    reducedMotion,
    pulse,
    orbit,
    shockwave,
    anim.durationMs,
    anim.sparkleCount,
    anim.orbitDurationMs,
    anim.hasPulseRing,
  ]);

  const scale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, anim.maxScale],
  });

  const translateY = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -anim.floatPx],
  });

  const rotateDeg = pulse.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [`-${anim.tiltDeg}deg`, '0deg', `${anim.tiltDeg}deg`],
  });

  const auraOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [anim.auraBaseOpacity, anim.auraPeakOpacity],
  });

  const orbitDeg = orbit.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const waveScale = shockwave.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, anim.pulseRingMaxScale],
  });

  const waveOpacity = shockwave.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0.55, 0.32, 0],
  });

  const uid = `rt_${tierIndex}_${size}`;
  const containerDim = Math.round(size * 1.25);

  return (
    <View style={[styles.wrap, { width: containerDim, height: containerDim }]}>
      {showAura && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.auraGlow,
            {
              width: containerDim,
              height: containerDim,
              opacity: auraOpacity,
              transform: [{ scale }],
            },
          ]}
        >
          <Svg width={containerDim} height={containerDim} viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id={`${uid}_soft_halo`} cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={cfg.auraColor} stopOpacity="0.65" />
                <Stop offset="55%" stopColor={cfg.auraColor} stopOpacity="0.22" />
                <Stop offset="100%" stopColor={cfg.auraColor} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx="50" cy="50" r="50" fill={`url(#${uid}_soft_halo)`} />
          </Svg>
        </Animated.View>
      )}

      {showAura && anim.hasPulseRing && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.waveRing,
            {
              width: size * 0.92,
              height: size * 0.92,
              borderRadius: size,
              borderColor: cfg.accentColor,
              opacity: waveOpacity,
              transform: [{ scale: waveScale }],
            },
          ]}
        />
      )}

      <Animated.View
        style={{
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [
            { translateY },
            { scale },
            ...(anim.tiltDeg > 0 ? [{ rotate: rotateDeg }] : []),
          ],
        }}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`${uid}_aura`} cx="50%" cy="48%" r="48%">
              <Stop offset="0%" stopColor={cfg.auraColor} stopOpacity="0.45" />
              <Stop offset="100%" stopColor={cfg.auraColor} stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id={`${uid}_body`} x1="15%" y1="5%" x2="85%" y2="95%">
              <Stop offset="0%" stopColor={cfg.primaryTop} />
              <Stop offset="100%" stopColor={cfg.primaryBottom} />
            </LinearGradient>
            <LinearGradient id={`${uid}_rim`} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={cfg.borderTop} />
              <Stop offset="100%" stopColor={cfg.borderBottom} />
            </LinearGradient>
          </Defs>

          <Circle cx="50" cy="50" r="46" fill={`url(#${uid}_aura)`} />

          {/* Wing / Orbital Crests for Higher Ranks */}
          {cfg.wingStyle === 'small' && (
            <G>
              <Path d="M16 32 C10 34 8 42 15 47 L22 40 Z" fill={cfg.wingColor} />
              <Path d="M84 32 C90 34 92 42 85 47 L78 40 Z" fill={cfg.wingColor} />
            </G>
          )}
          {cfg.wingStyle === 'medium' && (
            <G>
              <Path d="M13 28 C5 31 5 44 15 51 L23 41 Z" fill={cfg.wingColor} />
              <Path d="M87 28 C95 31 95 44 85 51 L77 41 Z" fill={cfg.wingColor} />
            </G>
          )}
          {cfg.wingStyle === 'grand' && (
            <G>
              <Path d="M12 24 C4 26 2 39 10 47 L20 39 Z" fill={cfg.wingColor} />
              <Path d="M14 44 C8 48 9 57 18 61 L23 50 Z" fill={cfg.wingColor} opacity="0.85" />
              <Path d="M88 24 C96 26 98 39 90 47 L80 39 Z" fill={cfg.wingColor} />
              <Path d="M86 44 C92 48 91 57 82 61 L77 50 Z" fill={cfg.wingColor} opacity="0.85" />
            </G>
          )}
          {cfg.wingStyle === 'orbital' && (
            <G>
              <Path
                d="M19 23 C4 36 4 64 21 79"
                stroke={cfg.wingColor}
                strokeWidth="5.5"
                strokeLinecap="round"
                fill="none"
              />
              <Path
                d="M81 23 C96 36 96 64 79 79"
                stroke={cfg.wingColor}
                strokeWidth="5.5"
                strokeLinecap="round"
                fill="none"
              />
              <Path d="M10 43 C6 48 7 56 14 59 L18 49 Z" fill="#A5F3FC" />
              <Path d="M90 43 C94 48 93 56 86 59 L82 49 Z" fill="#A5F3FC" />
            </G>
          )}

          {cfg.kind === 'gem-diamond' ? (
            <G>
              {/* Elongated 3D Faceted Diamond Gem (Diamond I-IV) */}
              <Polygon
                points="50,10 82,48 50,90 18,48"
                fill={`url(#${uid}_body)`}
                stroke={`url(#${uid}_rim)`}
                strokeWidth="5"
                strokeLinejoin="round"
              />
              {/* Left brighter facet */}
              <Polygon points="50,14 50,86 21,48" fill="#93C5FD" opacity="0.32" />
              {/* Center hollow/icy inner diamond */}
              <Polygon
                points="50,31 64,48 50,67 36,48"
                fill={cfg.innerFill}
                stroke={cfg.innerStroke}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <Polygon points="50,38 56,48 50,58 44,48" fill={cfg.primaryBottom} opacity="0.45" />
            </G>
          ) : (
            <G>
              {/* Classic Heraldic Curved Shield Silhouette */}
              <Path
                d="M50 12 L80 23 C81 53 71 75 50 88 C29 75 19 53 20 23 Z"
                fill={`url(#${uid}_body)`}
                stroke={`url(#${uid}_rim)`}
                strokeWidth="5.5"
                strokeLinejoin="round"
              />
              {/* Gloss highlight arc */}
              <Path
                d="M50 18 L73 26 C73.5 46 66 64 50 78 C34 64 26.5 46 27 26 Z"
                fill="#FFFFFF"
                opacity="0.09"
              />

              {cfg.kind === 'shield-diamond' && (
                <Polygon
                  points="50,34 63,49 50,64 37,49"
                  fill={cfg.innerFill}
                  stroke={cfg.innerStroke}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              )}

              {cfg.kind === 'shield-crown' && (
                <Path
                  d="M35 58 L34 40 L45 48 L50 45 L55 48 L66 40 L65 58 Z"
                  fill={cfg.innerFill}
                  stroke={cfg.innerStroke}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              )}

              {cfg.kind === 'shield-star' && (
                <Polygon
                  points="50,31 55.2,42.5 68,44 58.4,52.6 61.1,65 50,58.6 38.9,65 41.6,52.6 32,44 44.8,42.5"
                  fill={cfg.innerFill}
                  stroke={cfg.innerStroke}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              )}
            </G>
          )}
        </Svg>
      </Animated.View>

      {/* Progressive Orbiting Sparkles for Diamond -> Unbelievable */}
      {showAura && anim.sparkleCount > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.orbitLayer,
            {
              width: containerDim,
              height: containerDim,
              transform: [{ rotate: orbitDeg }],
            },
          ]}
        >
          <Svg width={containerDim} height={containerDim} viewBox="0 0 100 100">
            {SPARKLE_POSITIONS.slice(0, anim.sparkleCount).map((pt, i) => (
              <Circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r={tierIndex >= 22 ? 3.5 : tierIndex >= 16 ? 3 : 2.5}
                fill={i % 2 === 0 ? cfg.accentColor : '#FFFFFF'}
                opacity={0.9}
              />
            ))}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  auraGlow: {
    position: 'absolute',
  },
  waveRing: {
    position: 'absolute',
    borderWidth: 2,
  },
  orbitLayer: {
    position: 'absolute',
  },
});
