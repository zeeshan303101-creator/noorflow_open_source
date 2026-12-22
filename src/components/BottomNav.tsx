import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useNoorFlow, useNoorFlowTab } from '../context/NoorFlowContext';
import type { BlurTargetRef } from '../context/GlassBlurContext';
import { TabKey } from '../types/noorflow';
import { tr, TranslationKey } from '../data/i18n';
import {
  GLASS_LEVELS,
  isLegacyAndroidBlurFallback,
  TYPOGRAPHY,
} from '../theme/theme';
import { MOTION, useReducedMotion } from '../utils/motion';
import { HapticManager } from '../utils/haptics';

const TABS: Array<{
  key: TabKey;
  labelKey: TranslationKey;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'prayers', labelKey: 'navPrayers', icon: 'checkbox-outline', activeIcon: 'checkbox' },
  { key: 'timings', labelKey: 'navTimings', icon: 'time-outline', activeIcon: 'time' },
  { key: 'ranks', labelKey: 'navRanks', icon: 'trophy-outline', activeIcon: 'trophy' },
  { key: 'account', labelKey: 'navAccount', icon: 'person-outline', activeIcon: 'person' },
];

const PILL_PAD = 6;

/**
 * Floating Glass Capsule Navigation (G2 Level)
 * - Live native BlurView over scrollable content (68% white fill / 92% fallback Android < 31)
 * - 320ms ease-out cubic sliding tinted pill that subtly stretches while moving (120fps native driver)
 */
export const BottomNav: React.FC<{ blurTarget?: BlurTargetRef }> = React.memo(({ blurTarget }) => {
  const { theme, setActiveTab, todayPendingCount, profile } = useNoorFlow();
  const { activeTab } = useNoorFlowTab();
  const reducedMotion = useReducedMotion();
  const initialPillW = Math.min(Dimensions.get('window').width * 0.92, 404);
  const [pillWidth, setPillWidth] = useState(initialPillW);

  const activeIndex = Math.max(0, TABS.findIndex((t) => t.key === activeTab));
  const slotWidth = Math.max(48, (pillWidth - PILL_PAD * 2) / TABS.length);

  const sliderX = useRef(new Animated.Value(activeIndex * slotWidth)).current;
  const stretchAnim = useRef(new Animated.Value(1)).current;
  const prevIndexRef = useRef(activeIndex);

  useEffect(() => {
    const moved = prevIndexRef.current !== activeIndex;
    prevIndexRef.current = activeIndex;

    if (reducedMotion || !moved) {
      sliderX.setValue(activeIndex * slotWidth);
      stretchAnim.setValue(1);
      return;
    }

    Animated.parallel([
      Animated.spring(sliderX, {
        toValue: activeIndex * slotWidth,
        damping: 19,
        stiffness: 220,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(stretchAnim, {
          toValue: 1.18,
          duration: Math.round(MOTION.tabSlideMs * 0.42),
          easing: MOTION.easeOutCubic,
          useNativeDriver: true,
        }),
        Animated.spring(stretchAnim, {
          toValue: 1,
          damping: 16,
          stiffness: 210,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [activeIndex, reducedMotion, sliderX, slotWidth, stretchAnim]);

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 120) setPillWidth(w);
        }}
        style={[
          styles.pill,
          {
            backgroundColor: theme.isDark
              ? GLASS_LEVELS.G2.fillDark
              : isLegacyAndroidBlurFallback
                ? GLASS_LEVELS.G2.fillLightFallback
                : GLASS_LEVELS.G2.fillLight,
            borderColor: theme.isDark
              ? GLASS_LEVELS.G2.borderDark
              : GLASS_LEVELS.G2.borderLight,
            shadowColor: GLASS_LEVELS.G2.shadowColor,
            shadowOpacity: theme.isDark
              ? GLASS_LEVELS.G2.shadowOpacityDark
              : GLASS_LEVELS.G2.shadowOpacityLight,
          },
        ]}
      >
        {blurTarget && !isLegacyAndroidBlurFallback && (
          <BlurView
            blurTarget={blurTarget}
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={30}
            blurReductionFactor={3}
            tint={theme.isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}

        {/* Translucent glass fill over BlurView (Stitch Rose Pearl .glass-nav) */}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: theme.isDark
                ? 'rgba(255, 255, 255, 0.10)'
                : isLegacyAndroidBlurFallback
                  ? GLASS_LEVELS.G2.fillLightFallback
                  : 'rgba(255, 248, 251, 0.72)',
            },
          ]}
        />

        {/* Top-left to bottom-right diagonal white highlight */}
        <LinearGradient
          pointerEvents="none"
          colors={[
            theme.isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 248, 251, 0.56)',
            theme.isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(255, 240, 246, 0.16)',
            theme.isDark ? 'rgba(255, 255, 255, 0)' : 'rgba(252, 226, 236, 0.34)',
          ]}
          locations={[0, 0.5, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {/* 2 dp inner top light catchlight */}
        <View
          pointerEvents="none"
          style={[
            styles.innerTopLight,
            {
              backgroundColor: theme.isDark
                ? 'rgba(255, 255, 255, 0.16)'
                : 'rgba(255, 255, 255, 0.98)',
            },
          ]}
        />

        {/* Single rounded floating lens pill — Blush Soft-Peach active capsule in Light Mode */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.activeSlider,
            {
              width: slotWidth,
              backgroundColor: theme.isDark
                ? 'rgba(203, 213, 225, 0.22)'
                : 'rgba(255, 236, 239, 0.88)',
              borderColor: theme.isDark
                ? 'rgba(226, 232, 240, 0.48)'
                : 'rgba(184, 59, 102, 0.20)',
              shadowColor: theme.isDark ? '#64748B' : '#B83B66',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: theme.isDark ? 0.28 : 0.12,
              shadowRadius: 12,
              transform: [{ translateX: sliderX }, { scaleX: stretchAnim }],
            },
          ]}
        >
          <LinearGradient
            colors={[
              theme.isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.45)',
              'rgba(255, 255, 255, 0)',
            ]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const activeColor = theme.isDark ? theme.emeraldText : theme.primary;
          const inactiveColor = theme.textSecondary;
          return (
            <TouchableOpacity
              key={tab.key}
              style={styles.tabBtn}
              delayPressIn={0}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              onPress={() => {
                if (tab.key !== activeTab) {
                  HapticManager.selection();
                  setActiveTab(tab.key);
                }
              }}
              activeOpacity={0.76}
            >
              <View style={styles.iconSlot}>
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.icon}
                  size={20}
                  color={isActive ? activeColor : inactiveColor}
                />
                {tab.key === 'prayers' && todayPendingCount > 0 && (
                  <View style={[styles.badge, { backgroundColor: theme.isDark ? theme.inkPrimary : theme.primary }]}>
                    <Text style={[styles.badgeText, TYPOGRAPHY.tabular, { color: theme.isDark ? '#1E293B' : '#FFFFFF' }]}>
                      {todayPendingCount}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.label,
                  { color: isActive ? activeColor : inactiveColor },
                  isActive && styles.labelActive,
                ]}
                numberOfLines={1}
              >
                {tr(profile.language, tab.labelKey)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', bottom: 16, left: 0, right: 0, alignItems: 'center' },
  pill: {
    width: '92%',
    maxWidth: 404,
    flexDirection: 'row',
    alignItems: 'center',
    padding: PILL_PAD,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 14 },
    shadowRadius: 34,
    elevation: 0,
  },
  innerTopLight: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1.5,
  },
  activeSlider: {
    position: 'absolute',
    left: PILL_PAD,
    top: PILL_PAD,
    bottom: PILL_PAD,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 0,
  },
  tabBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 999,
    gap: 2,
  },
  iconSlot: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -12,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  badgeText: { fontSize: 10, fontWeight: '700' },
  label: { fontSize: 11, fontWeight: '500' },
  labelActive: { fontWeight: '700' },
});
