import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useGlassOverlayBlurTarget } from '../context/GlassBlurContext';
import { isLegacyAndroidBlurFallback, NoorTheme } from '../theme/theme';
import { useReducedMotion } from '../utils/motion';

interface FloatingGlassModalProps {
  visible: boolean;
  onClose: () => void;
  theme: NoorTheme;
  title: string;
  overline?: string;
  subtitle?: string;
  maxWidth?: number;
  footerSlot?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Centered translucent liquid-glass dialog over a full-screen blurred scrim
 * (Trimzi receipt-card frosted glass aesthetic). Unmounts cleanly on close.
 */
export const FloatingGlassModal: React.FC<FloatingGlassModalProps> = ({
  visible,
  onClose,
  theme,
  title,
  overline,
  subtitle,
  maxWidth = 420,
  footerSlot,
  children,
}) => {
  const overlayBlurTarget = useGlassOverlayBlurTarget();
  const reducedMotion = useReducedMotion();
  const overlayOpacity = useRef(new Animated.Value(0.75)).current;
  const cardScale = useRef(new Animated.Value(0.96)).current;
  const cardTranslateY = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      overlayOpacity.setValue(1);
      cardScale.setValue(1);
      cardTranslateY.setValue(0);
      return;
    }
    overlayOpacity.setValue(0.65);
    cardScale.setValue(0.95);
    cardTranslateY.setValue(14);
    Animated.parallel([
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 140,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(cardScale, {
        toValue: 1,
        stiffness: 300,
        damping: 24,
        mass: 0.85,
        useNativeDriver: true,
      }),
      Animated.spring(cardTranslateY, {
        toValue: 0,
        stiffness: 300,
        damping: 24,
        mass: 0.85,
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible, reducedMotion, overlayOpacity, cardScale, cardTranslateY]);

  if (!visible) return null;

  const canLiveBlur = Boolean(overlayBlurTarget) && !isLegacyAndroidBlurFallback;
  const cardFill = theme.isDark
    ? 'rgba(17, 24, 54, 0.72)'
    : isLegacyAndroidBlurFallback
      ? 'rgba(255, 248, 251, 0.95)'
      : 'rgba(255, 248, 251, 0.84)';
  const cardBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.24)'
    : 'rgba(255, 255, 255, 0.92)';
  const scrimBg = theme.isDark
    ? 'rgba(8, 12, 28, 0.56)'
    : theme.sheetScrim;

  return (
    <Animated.View style={[styles.rootOverlay, { opacity: overlayOpacity }]}>
      {canLiveBlur && (
        <BlurView
          blurTarget={overlayBlurTarget}
          blurMethod="dimezisBlurViewSdk31Plus"
          intensity={24}
          blurReductionFactor={4}
          tint={theme.isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: scrimBg }]}
        onPress={onClose}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
        style={styles.centerStage}
      >
        <Animated.View
          style={[
            styles.card,
            {
              maxWidth,
              backgroundColor: cardFill,
              borderColor: cardBorder,
              shadowColor: theme.shadowColor,
              shadowOpacity: theme.isDark ? 0.45 : 0.16,
              transform: [{ scale: cardScale }, { translateY: cardTranslateY }],
            },
          ]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={
              theme.isDark
                ? ['rgba(255, 255, 255, 0.14)', 'rgba(255, 255, 255, 0.02)', 'rgba(255, 255, 255, 0.08)']
                : ['rgba(255, 255, 255, 0.36)', 'rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0.14)']
            }
            locations={[0, 0.45, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[
              styles.topRim,
              {
                backgroundColor: theme.isDark
                  ? 'rgba(255, 255, 255, 0.36)'
                  : 'rgba(255, 255, 255, 0.92)',
              },
            ]}
          />

          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              {overline ? (
                <Text
                  style={[
                    styles.overline,
                    { color: theme.isDark ? '#CBD5E1' : theme.emeraldDeep },
                  ]}
                  numberOfLines={1}
                >
                  {overline}
                </Text>
              ) : null}
              <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeCircle,
                {
                  backgroundColor: theme.isDark
                    ? 'rgba(255, 255, 255, 0.14)'
                    : 'rgba(255, 255, 255, 0.62)',
                  borderColor: theme.isDark
                    ? 'rgba(255, 255, 255, 0.24)'
                    : '#FFFFFF',
                },
              ]}
              hitSlop={8}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={18} color={theme.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollBody}
          >
            {children}
          </ScrollView>

          {footerSlot}
        </Animated.View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  rootOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 85,
    elevation: 22,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  card: {
    width: '100%',
    maxHeight: '86%',
    borderRadius: 28,
    borderWidth: 1.5,
    overflow: 'hidden',
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 18 },
    shadowRadius: 34,
    elevation: 18,
  },
  topRim: {
    position: 'absolute',
    top: 0,
    left: 22,
    right: 22,
    height: 1.5,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    gap: 10,
  },
  overline: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 2,
  },
  title: {
    fontSize: 17.5,
    fontWeight: '800',
    lineHeight: 23,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
    marginTop: 3,
  },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
});
