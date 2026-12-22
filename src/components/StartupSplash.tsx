import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

interface StartupSplashProps {
  readyToExit: boolean;
  onFinish: () => void;
}

/**
 * Restores the exact original NoorFlow v1.0.76 launch crest shown in the recording:
 * Deep emerald backdrop with centered concentric dashed gold halo + crescent moon & star.
 */
export const StartupSplash: React.FC<StartupSplashProps> = ({ readyToExit, onFinish }) => {
  const logoScale = useRef(new Animated.Value(0.84)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const containerOpacity = useRef(new Animated.Value(1)).current;

  const minElapsedRef = useRef(false);
  const readyRef = useRef(readyToExit);
  readyRef.current = readyToExit;
  const exitingRef = useRef(false);

  const tryExit = () => {
    if (exitingRef.current || !minElapsedRef.current || !readyRef.current) return;
    exitingRef.current = true;
    Animated.timing(containerOpacity, {
      toValue: 0,
      duration: 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      onFinish();
    });
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        tension: 110,
        friction: 10,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      minElapsedRef.current = true;
      tryExit();
    }, 120);

    return () => {
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (readyToExit) {
      tryExit();
    }
  }, [readyToExit]);

  return (
    <Animated.View style={[styles.overlay, { opacity: containerOpacity }]}>
      <LinearGradient
        colors={['#64748B', '#475569', '#334155']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={styles.gradient}
      >
        <Animated.View
          style={[
            styles.crestWrap,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <Svg width={156} height={156} viewBox="0 0 156 156">
            <Defs>
              <RadialGradient id="splashGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#CBD5E1" stopOpacity="0.65" />
                <Stop offset="70%" stopColor="#64748B" stopOpacity="0.28" />
                <Stop offset="100%" stopColor="#334155" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx="78" cy="78" r="76" fill="url(#splashGlow)" />
            {/* Outer subtle dashed gold orbit */}
            <Circle
              cx="78"
              cy="78"
              r="60"
              stroke="rgba(214, 184, 120, 0.38)"
              strokeWidth={1.25}
              strokeDasharray="5 5"
              fill="rgba(255, 255, 255, 0.04)"
            />
            {/* Geometric subtle star polygon */}
            <Path
              d="M78 24 L92 38 L112 38 L112 58 L126 72 L112 86 L112 106 L92 106 L78 120 L64 106 L44 106 L44 86 L30 72 L44 58 L44 38 L64 38 Z"
              transform="translate(0, 6)"
              stroke="rgba(214, 184, 120, 0.26)"
              strokeWidth={1.1}
              fill="rgba(226, 232, 240, 0.24)"
            />
            {/* Inner frosted slate-grey disc with cool silver border */}
            <Circle
              cx="78"
              cy="78"
              r="34"
              fill="rgba(71, 85, 105, 0.88)"
              stroke="#D6B878"
              strokeWidth={1.5}
            />
            {/* Solid Champagne Gold crescent moon */}
            <Path
              d="M84 57 C72 57 63 66.5 63 78 C63 89.5 72 99 84 99 C77 96 73 88 73 78 C73 68 77 60 84 57 Z"
              fill="#E5C878"
            />
            {/* Gold star beside crescent */}
            <Path
              d="M89 69 L91.2 74 L96.5 74.4 L92.4 77.8 L93.7 83 L89 80.1 L84.3 83 L85.6 77.8 L81.5 74.4 L86.8 74 Z"
              fill="#F3DA92"
            />
          </Svg>
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
  },
  gradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crestWrap: {
    width: 156,
    height: 156,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
