import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { useGlassScrollY } from '../context/GlassBlurContext';
import { MOTION, useReducedMotion } from '../utils/motion';

interface MeshBackgroundProps {
  isDark?: boolean;
}

/**
 * Dawn Sky behind Real Liquid Glass — Rich Saturated Ambient Mesh Backdrop
 * 5 saturated soft blobs (peach #FFC9A8, lavender #CFC6FF, sky #BFD9FF, mint #BDF0DC, gold #FFE3A3)
 * at 55–70% opacity, radius 60–90% of screen width, 32s slow drift + max 12dp scroll parallax.
 */
export const MeshBackground: React.FC<MeshBackgroundProps> = React.memo(({ isDark }) => {
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const scrollY = useGlassScrollY();
  const drift = useRef(new Animated.Value(0)).current;
  const [isForeground, setIsForeground] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setIsForeground(state === 'active');
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (reducedMotion || !isForeground) {
      drift.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: MOTION.meshDriftMs / 2,
          easing: MOTION.easeInOutSine,
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: MOTION.meshDriftMs / 2,
          easing: MOTION.easeInOutSine,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [drift, isForeground, reducedMotion]);

  const tx = drift.interpolate({ inputRange: [0, 1], outputRange: [-14, 14] });
  const ty = drift.interpolate({ inputRange: [0, 1], outputRange: [-10, 10] });
  const parallaxY = scrollY
    ? scrollY.interpolate({
        inputRange: [0, 600],
        outputRange: [0, -12],
        extrapolate: 'clamp',
      })
    : 0;

  const vbW = Math.max(320, Math.round(width || 400));
  const vbH = Math.max(640, Math.round(height || 840));
  const rPeach = Math.round(vbW * 0.78);
  const rGold = Math.round(vbW * 0.64);
  const rLavender = Math.round(vbW * 0.84);
  const rMint = Math.round(vbW * 0.72);
  const rSky = Math.round(vbW * 0.88);

  return (
    <View style={styles.wrap} pointerEvents="none" renderToHardwareTextureAndroid>
      <LinearGradient
        colors={isDark ? ['#0B1026', '#0E1535', '#0B1026'] : ['#FFF5F8', '#FFF0F5', '#FFF5F8']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View
        style={[
          styles.driftLayer,
          reducedMotion
            ? undefined
            : {
                transform: [
                  { translateX: tx },
                  { translateY: ty },
                  ...(scrollY ? [{ translateY: parallaxY as Animated.AnimatedInterpolation<number> }] : []),
                ],
              },
        ]}
      >
        <Svg width="100%" height="100%" viewBox={`0 0 ${vbW} ${vbH}`} preserveAspectRatio="none">
          <Defs>
            {/* Blob 1: Top-right Blush Pink */}
            <RadialGradient id="meshPeachBlob" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={isDark ? '#4F2462' : '#FCCEE0'} stopOpacity={isDark ? '0.68' : '0.86'} />
              <Stop offset="55%" stopColor={isDark ? '#321D4C' : '#FADBE0'} stopOpacity={isDark ? '0.32' : '0.45'} />
              <Stop offset="100%" stopColor={isDark ? '#0B1026' : '#FFF5F8'} stopOpacity="0" />
            </RadialGradient>

            {/* Blob 2: Top-left Rose Wash */}
            <RadialGradient id="meshGoldBlob" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={isDark ? '#4F3B12' : '#F7C0DA'} stopOpacity={isDark ? '0.52' : '0.78'} />
              <Stop offset="55%" stopColor={isDark ? '#2B2214' : '#FFD9E3'} stopOpacity={isDark ? '0.24' : '0.42'} />
              <Stop offset="100%" stopColor={isDark ? '#0B1026' : '#FFF5F8'} stopOpacity="0" />
            </RadialGradient>

            {/* Blob 3: Mid-left Soft Rose Mist */}
            <RadialGradient id="meshLavenderBlob" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={isDark ? '#243076' : '#FAD6E8'} stopOpacity={isDark ? '0.66' : '0.80'} />
              <Stop offset="56%" stopColor={isDark ? '#1A2152' : '#FFEBF7'} stopOpacity={isDark ? '0.30' : '0.42'} />
              <Stop offset="100%" stopColor={isDark ? '#0B1026' : '#FFF5F8'} stopOpacity="0" />
            </RadialGradient>

            {/* Blob 4: Center Lavender Blush */}
            <RadialGradient id="meshMintBlob" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={isDark ? '#475569' : '#F4CCE4'} stopOpacity={isDark ? '0.56' : '0.76'} />
              <Stop offset="56%" stopColor={isDark ? '#334155' : '#FFECF0'} stopOpacity={isDark ? '0.26' : '0.38'} />
              <Stop offset="100%" stopColor={isDark ? '#0B1026' : '#FFF5F8'} stopOpacity="0" />
            </RadialGradient>

            {/* Blob 5: Bottom Warm Rose Glow */}
            <RadialGradient id="meshSkyBlob" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={isDark ? '#12466B' : '#FFEEF5'} stopOpacity={isDark ? '0.64' : '0.85'} />
              <Stop offset="56%" stopColor={isDark ? '#0E2E4E' : '#FAD6E8'} stopOpacity={isDark ? '0.28' : '0.38'} />
              <Stop offset="100%" stopColor={isDark ? '#0B1026' : '#FFF5F8'} stopOpacity="0" />
            </RadialGradient>
          </Defs>

          <Circle cx={vbW * 0.88} cy={vbH * 0.16} r={rPeach} fill="url(#meshPeachBlob)" />
          <Circle cx={vbW * 0.12} cy={vbH * 0.10} r={rGold} fill="url(#meshGoldBlob)" />
          <Circle cx={vbW * 0.16} cy={vbH * 0.62} r={rLavender} fill="url(#meshLavenderBlob)" />
          <Circle cx={vbW * 0.54} cy={vbH * 0.42} r={rMint} fill="url(#meshMintBlob)" />
          <Circle cx={vbW * 0.84} cy={vbH * 0.86} r={rSky} fill="url(#meshSkyBlob)" />

          {/* Curved dawn refraction ribbons */}
          <Path
            d={`M -30 ${vbH * 0.24} Q ${vbW * 0.45} ${vbH * 0.11} ${vbW + 40} ${vbH * 0.30}`}
            stroke="#FFFFFF"
            strokeOpacity={isDark ? 0.08 : 0.38}
            strokeWidth={1.5}
            fill="none"
          />
          <Path
            d={`M -30 ${vbH * 0.62} Q ${vbW * 0.55} ${vbH * 0.74} ${vbW + 40} ${vbH * 0.54}`}
            stroke="#FFFFFF"
            strokeOpacity={isDark ? 0.08 : 0.38}
            strokeWidth={1.3}
            fill="none"
          />
          <Path
            d={`M ${vbW * 0.12} ${vbH + 10} Q ${vbW * 0.52} ${vbH * 0.82} ${vbW + 30} ${vbH * 0.90}`}
            stroke="#FFFFFF"
            strokeOpacity={isDark ? 0.06 : 0.34}
            strokeWidth={1.1}
            fill="none"
          />
        </Svg>
      </Animated.View>
    </View>
  );
});

export const AmbientAuraBackdrop = MeshBackground;

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  driftLayer: {
    position: 'absolute',
    top: -24,
    left: -24,
    right: -24,
    bottom: -24,
  },
});
