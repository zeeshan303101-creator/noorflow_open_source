import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { playPrayerSlideDroplet } from '../utils/soundEffects';
import { HapticManager } from '../utils/haptics';

interface SlideToConfirmProps {
  label: string;
  bgColor: string;
  borderColor: string;
  knobColor: string;
  knobIconColor?: string;
  textColor: string;
  soundVariant?: 'jamaat' | 'qaza' | 'unmark';
  soundEnabled?: boolean;
  onConfirm: () => void;
}

const KNOB_SIZE = 44;
const TRACK_PADDING = 5;

export const SlideToConfirm: React.FC<SlideToConfirmProps> = ({
  label,
  bgColor,
  borderColor,
  knobColor,
  knobIconColor = '#FFFFFF',
  textColor,
  soundVariant = 'jamaat',
  soundEnabled = true,
  onConfirm,
}) => {
  const [trackWidth, setTrackWidth] = useState(280);
  const [confirmed, setConfirmed] = useState(false);
  const maxSlide = Math.max(trackWidth - KNOB_SIZE - TRACK_PADDING * 2, 100);
  const maxSlideRef = useRef(maxSlide);
  maxSlideRef.current = maxSlide;

  const translateX = useRef(new Animated.Value(0)).current;
  const knobScale = useRef(new Animated.Value(1)).current;
  const confirmedRef = useRef(false);
  const lastWhooshAt = useRef(0);
  const lastWhooshProgress = useRef(0);
  const mountedRef = useRef(true);

  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;
  const soundVariantRef = useRef(soundVariant);
  soundVariantRef.current = soundVariant;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    confirmedRef.current = false;
    setConfirmed(false);
    translateX.setValue(0);
    knobScale.setValue(1);
  }, [label]);

  const triggerConfirm = (limit: number) => {
    if (confirmedRef.current) return;
    confirmedRef.current = true;
    if (soundEnabledRef.current) {
      playPrayerSlideDroplet(soundVariantRef.current);
    }
    HapticManager.threshold();

    // Crisp 55ms native glide to end, then hand off smoothly
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: limit,
        duration: 55,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(knobScale, {
        toValue: 1.04,
        duration: 55,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (!mountedRef.current) return;
      onConfirmRef.current();
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !confirmedRef.current,
      onMoveShouldSetPanResponder: (_, gs) =>
        !confirmedRef.current && Math.abs(gs.dx) > Math.abs(gs.dy) && Math.abs(gs.dx) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (confirmedRef.current) return;
        HapticManager.gestureStart();
        translateX.stopAnimation();
        Animated.spring(knobScale, {
          toValue: 1.04,
          useNativeDriver: true,
          tension: 180,
          friction: 16,
        }).start();
      },
      onPanResponderMove: (_, gestureState) => {
        if (confirmedRef.current) return;
        const limit = maxSlideRef.current;
        const clamped = Math.max(0, Math.min(gestureState.dx, limit));
        translateX.setValue(clamped);

        const progress = clamped / Math.max(1, limit);
        if (progress >= 0.72) {
          triggerConfirm(limit);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (confirmedRef.current) return;
        const limit = maxSlideRef.current;
        if (
          gestureState.dx >= limit * 0.45 ||
          (gestureState.vx > 0.36 && gestureState.dx >= limit * 0.28)
        ) {
          triggerConfirm(limit);
        } else {
          Animated.parallel([
            Animated.spring(translateX, {
              toValue: 0,
              useNativeDriver: true,
              tension: 160,
              friction: 18,
            }),
            Animated.spring(knobScale, {
              toValue: 1,
              useNativeDriver: true,
              tension: 160,
              friction: 18,
            }),
          ]).start();
        }
      },
      onPanResponderTerminate: () => {
        if (!confirmedRef.current) {
          Animated.parallel([
            Animated.spring(translateX, { toValue: 0, useNativeDriver: true, tension: 160, friction: 18 }),
            Animated.spring(knobScale, { toValue: 1, useNativeDriver: true, tension: 160, friction: 18 }),
          ]).start();
        }
      },
    })
  ).current;

  // Pure transform-based fill sweep so ALL properties run on native UI thread (useNativeDriver: true)
  const initialOffset = -(trackWidth - KNOB_SIZE - TRACK_PADDING);
  const fillTranslateX = translateX.interpolate({
    inputRange: [0, maxSlide],
    outputRange: [initialOffset, 0],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.track,
        {
          backgroundColor: bgColor,
          borderColor,
        },
      ]}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 40) setTrackWidth(w);
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.fillSweep,
          {
            width: trackWidth,
            backgroundColor: knobColor,
            opacity: confirmed ? 0.28 : 0.18,
            transform: [{ translateX: fillTranslateX }],
          },
        ]}
      />
      <Text style={[styles.label, { color: textColor }]} numberOfLines={1}>
        {confirmed ? 'Confirmed' : label}
      </Text>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.knob,
          {
            backgroundColor: knobColor,
            transform: [{ translateX }, { scale: knobScale }],
          },
        ]}
      >
        {confirmed ? (
          <Ionicons name="checkmark" size={20} color={knobIconColor} />
        ) : (
          <>
            <Ionicons name="chevron-forward" size={16} color={knobIconColor} />
            <Ionicons name="chevron-forward" size={16} color={knobIconColor} style={{ marginLeft: -9 }} />
          </>
        )}
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  track: {
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: TRACK_PADDING,
    overflow: 'hidden',
  },
  fillSweep: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 27,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '800',
    paddingLeft: 38,
  },
  knob: {
    position: 'absolute',
    left: TRACK_PADDING,
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
});
