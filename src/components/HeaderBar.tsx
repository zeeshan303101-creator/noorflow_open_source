import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useNoorFlow, useNoorFlowAlerts } from '../context/NoorFlowContext';
import { AvatarBadge } from './AvatarBadge';
import { computeSeasonalRank } from '../utils/prayerTimes';
import { useGlassBlurTarget } from '../context/GlassBlurContext';
import {
  GLASS_LEVELS,
  isLegacyAndroidBlurFallback,
  TYPOGRAPHY,
} from '../theme/theme';

export const HeaderBar: React.FC = React.memo(() => {
  const {
    theme,
    isDark,
    toggleTheme,
    now,
    profile,
    stats,
    toggleAlerts,
    setActiveTab,
    isAdmin,
  } = useNoorFlow();
  const { unreadAlertCount } = useNoorFlowAlerts();

  const mySeasonRank = useMemo(() => computeSeasonalRank(profile, now), [profile, now]);
  const backdropBlurTarget = useGlassBlurTarget();

  const btnGlassStyle = {
    backgroundColor: isDark
      ? 'rgba(255, 255, 255, 0.10)'
      : isLegacyAndroidBlurFallback
        ? 'rgba(255, 255, 255, 0.92)'
        : 'rgba(255, 255, 255, 0.72)',
    borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.96)',
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark
            ? GLASS_LEVELS.G2.fillDark
            : isLegacyAndroidBlurFallback
              ? GLASS_LEVELS.G2.fillLightFallback
              : GLASS_LEVELS.G2.fillLight,
          borderBottomColor: isDark
            ? GLASS_LEVELS.G2.borderDark
            : GLASS_LEVELS.G2.borderLight,
          shadowColor: GLASS_LEVELS.G2.shadowColor,
          shadowOpacity: isDark
            ? GLASS_LEVELS.G2.shadowOpacityDark
            : GLASS_LEVELS.G2.shadowOpacityLight,
        },
      ]}
    >
      {backdropBlurTarget && !isLegacyAndroidBlurFallback && (
        <BlurView
          blurTarget={backdropBlurTarget}
          blurMethod="dimezisBlurViewSdk31Plus"
          intensity={GLASS_LEVELS.G2.blur}
          blurReductionFactor={4}
          tint={isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}

      {/* Top-left to bottom-right specular reflection */}
      <LinearGradient
        pointerEvents="none"
        colors={[
          isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 255, 255, 0.56)',
          'rgba(255, 255, 255, 0)',
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <TouchableOpacity
        style={[
          styles.brandPill,
          {
            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.10)' : theme.mutedChampagne,
            borderColor: isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.72)',
          },
        ]}
        onPress={() => setActiveTab('prayers')}
        delayPressIn={0}
        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
        activeOpacity={0.78}
      >
        <View
          style={[
            styles.logoBadge,
            {
              backgroundColor: theme.emerald,
              borderColor: 'rgba(255, 255, 255, 0.80)',
            },
          ]}
        >
          <Image source={require('../../assets/logo.png')} style={styles.logoImage} resizeMode="cover" />
        </View>
        <Text style={[styles.brandText, { color: theme.textPrimary }]} numberOfLines={1}>
          NoorFlow
        </Text>
      </TouchableOpacity>

      <View style={styles.actions}>

        <TouchableOpacity
          style={[styles.iconBtn, btnGlassStyle]}
          onPress={toggleAlerts}
          delayPressIn={0}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          activeOpacity={0.68}
        >
          <Ionicons name="notifications-outline" size={15} color={theme.textPrimary} />
          {unreadAlertCount > 0 && (
            <View style={[styles.badge, { backgroundColor: isDark ? theme.inkPrimary : theme.primary }]}>
              <Text style={[styles.badgeText, TYPOGRAPHY.tabular, { color: isDark ? '#1E293B' : '#FFFFFF' }]}>
                {unreadAlertCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.iconBtn, btnGlassStyle]}
          onPress={toggleTheme}
          delayPressIn={0}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          activeOpacity={0.72}
        >
          <Ionicons
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={14}
            color={isDark ? theme.gold : theme.textPrimary}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.userPill, btnGlassStyle]}
          onPress={() => setActiveTab('account')}
          delayPressIn={0}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 6 }}
          activeOpacity={0.72}
        >
          <AvatarBadge
            emblemId={profile.emblemId}
            size={20}
            goldRing={stats.goldCrescentUnlocked || isAdmin}
            seasonTierIndex={mySeasonRank.tierIndex}
            trialStartedAt={profile.avatarTrialStartedAt}
            nowMs={now.getTime()}
            allowAdminUnlock={isAdmin}
          />
          <Text style={[styles.userName, { color: theme.textPrimary }]} numberOfLines={1}>
            {profile.name}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 6,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 30,
    elevation: 0,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 4,
    paddingRight: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    flexShrink: 0,
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  logoBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  brandText: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 15,
    height: 15,
    borderRadius: 7.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  userPill: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 32,
    paddingLeft: 4,
    paddingRight: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
    maxWidth: 124,
    flexShrink: 1,
    minWidth: 46,
  },
  userName: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: -0.1,
    flexShrink: 1,
  },
});
