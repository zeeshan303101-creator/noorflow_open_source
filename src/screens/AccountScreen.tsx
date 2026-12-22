import React, { useMemo, useState } from 'react';
import { Alert, Animated, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient as SvgRadial, Stop } from 'react-native-svg';
import { useNoorFlow } from '../context/NoorFlowContext';
import { useGlassScrollY } from '../context/GlassBlurContext';
import { resolveAvatar } from '../data/mockData';
import { computeSeasonalRank } from '../utils/prayerTimes';
import { APP_LANGUAGES, tr } from '../data/i18n';
import { AccountSubModalKey } from '../components/AccountSubModals';
import { GlassCard, getGlassSurfaceStyle } from '../components/LiquidGlassCard';
import {
  GlassButton,
  GlassChip,
  ListRow,
  ProgressTrack,
} from '../components/GlassPrimitives';
import { AvatarBadge } from '../components/AvatarBadge';
import { RADII, SPACING, TYPOGRAPHY } from '../theme/theme';
import { APP_VERSION_CODE, APP_VERSION_NAME, DEFAULT_APK_UPDATE_URL } from '../constants/appVersion';

interface AccountScreenProps {
  onOpenSubModal: (key: AccountSubModalKey) => void;
}

export const AccountScreen: React.FC<AccountScreenProps> = React.memo(({ onOpenSubModal }) => {
  const insets = useSafeAreaInsets();
  const scrollY = useGlassScrollY();
  const {
    theme,
    now,
    profile,
    googleUser,
    isGuest,
    signInWithGoogleAccount,
    stats,
    userRank,
    activeMasjid,
    isAdmin,
    appReleasePolicy,
    isUpdateAvailable,
    checkForAppUpdate,
  } = useNoorFlow();
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const latestVerNormalized = appReleasePolicy?.latestVersionName?.trim().replace(/^v/i, '');

  const handleCheckAppUpdate = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const res = await checkForAppUpdate();
      const targetUrl = res.policy?.updateUrl?.trim() || DEFAULT_APK_UPDATE_URL;
      const latestVer = res.policy?.latestVersionName?.trim().replace(/^v/i, '') || APP_VERSION_NAME;
      if (res.updateAvailable || res.updateRequired) {
        Alert.alert(
          'New Update Available',
          res.policy?.updateMessage?.trim() ||
            `NoorFlow v${latestVer} is available (installed v${APP_VERSION_NAME}).`,
          [
            { text: 'Later', style: 'cancel' },
            {
              text: 'Update Now',
              onPress: () => {
                Linking.openURL(targetUrl).catch(() => {});
              },
            },
          ]
        );
      } else {
        Alert.alert(
          'App is Up to Date',
          `You are using the latest NoorFlow v${APP_VERSION_NAME} (build ${APP_VERSION_CODE}).`
        );
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleLinkGoogle = async () => {
    if (linkingGoogle) return;
    setLinkingGoogle(true);
    try {
      const res = await signInWithGoogleAccount();
      Alert.alert(
        'Google Account Linked',
        res.restored
          ? `Welcome back, ${res.name}! Your Guest progress & cloud streaks are synced and backed up.`
          : `Assalamu Alaikum, ${res.name}! Your streaks, prayers & settings are now backed up to Google.`
      );
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code;
      const msg = e instanceof Error ? e.message : 'Unable to link Google Account right now.';
      if (code !== 'E_CANCELLED' && !/was cancelled/i.test(msg)) {
        Alert.alert('Google Sign-In', msg);
      }
    } finally {
      setLinkingGoogle(false);
    }
  };

  const lang = profile.language;
  const mySeasonRank = useMemo(() => computeSeasonalRank(profile, now), [profile, now]);
  const avatar = useMemo(
    () =>
      resolveAvatar(
        profile.emblemId,
        mySeasonRank.tierIndex,
        profile.avatarTrialStartedAt,
        now.getTime(),
        isAdmin
      ),
    [profile.emblemId, mySeasonRank.tierIndex, profile.avatarTrialStartedAt, now, isAdmin]
  );
  const langLabel = APP_LANGUAGES.find((l) => l.id === (lang || 'default'))?.nativeLabel || 'Default';
  const dividerStyle = [styles.divider, { backgroundColor: theme.borderBottomEdge }];

  return (
    <Animated.ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingBottom: Math.max(insets.bottom, 16) + 124 },
      ]}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={16}
      onScroll={
        scrollY
          ? Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
              useNativeDriver: true,
            })
          : undefined
      }
    >
      {/* Profile Hero Card (Stitch Warm Pearl G2 Liquid Glass + 64dp Avatar over #F9DED0 peach halo) */}
      <GlassCard
        theme={theme}
        level="G2"
        tint="none"
        radius={RADII.hero}
        contentStyle={styles.heroCardInner}
      >
        <View style={styles.profileTopRow}>
          <View style={styles.avatarGlowWrap}>
            <Svg width={92} height={92} viewBox="0 0 92 92" style={styles.avatarGlowSvg} pointerEvents="none">
              <Defs>
                <SvgRadial id="accAvatarGlow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor={theme.isDark ? '#CBD5E1' : '#FCCEE0'} stopOpacity={theme.isDark ? 0.38 : 0.85} />
                  <Stop offset="58%" stopColor={theme.isDark ? '#64748B' : '#FFD9E3'} stopOpacity={theme.isDark ? 0.18 : 0.45} />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </SvgRadial>
              </Defs>
              <Circle cx="46" cy="46" r="46" fill="url(#accAvatarGlow)" />
            </Svg>
            <View
              style={
                !theme.isDark
                  ? {
                      padding: 3,
                      borderRadius: 999,
                      borderWidth: 2,
                      borderColor: '#FFD9E3',
                      backgroundColor: '#FFFFFF',
                    }
                  : undefined
              }
            >
              <AvatarBadge
                emblemId={profile.emblemId}
                size={64}
                goldRing={stats.goldCrescentUnlocked || isAdmin}
                seasonTierIndex={mySeasonRank.tierIndex}
                trialStartedAt={profile.avatarTrialStartedAt}
                nowMs={now.getTime()}
                allowAdminUnlock={isAdmin}
              />
            </View>
          </View>
          <View style={styles.profileMetaCol}>
            <Text style={[TYPOGRAPHY.section, { color: theme.inkPrimary }]} numberOfLines={1}>
              {profile.name}
            </Text>
            <Text
              style={[TYPOGRAPHY.caption, TYPOGRAPHY.tabular, { color: theme.textSecondary, marginTop: 2 }]}
              numberOfLines={1}
            >
              Age {profile.age} · Rank #{userRank}
            </Text>
            <View style={styles.emblemLine}>
              <Ionicons name="sparkles-outline" size={12} color={theme.isDark ? theme.emeraldDeep : theme.goldText} />
              <Text style={[TYPOGRAPHY.caption, { color: theme.isDark ? theme.emeraldDeep : theme.goldText }]} numberOfLines={1}>
                {avatar.name}
              </Text>
            </View>
            {googleUser?.email || profile.email ? (
              <Text
                style={[TYPOGRAPHY.caption, { color: theme.textMuted, marginTop: 1 }]}
                numberOfLines={1}
              >
                {googleUser?.email || profile.email}
              </Text>
            ) : null}
          </View>
          <TouchableOpacity
            style={[
              styles.editCircle,
              getGlassSurfaceStyle(theme, theme.isDark ? 'clear' : 'neuControl'),
              theme.isDark && {
                borderWidth: 1.5,
                borderColor: 'rgba(255, 255, 255, 0.28)',
                shadowColor: theme.shadowColor,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 8,
              },
            ]}
            onPress={() => onOpenSubModal('personal')}
            hitSlop={6}
            accessibilityLabel="Edit profile"
          >
            <Ionicons name="pencil-outline" size={17} color={theme.inkPrimary} />
          </TouchableOpacity>
        </View>

        <View style={styles.chipsRow}>
          <GlassChip
            theme={theme}
            tone={theme.isDark ? 'emerald' : 'neutral'}
            label={`${stats.totalPrayersLogged} ${stats.totalPrayersLogged === 1 ? 'prayer' : 'prayers'}`}
          />
          <GlassChip
            theme={theme}
            tone="emerald"
            label={`${stats.allTimePoints} pts`}
          />
          <GlassChip
            theme={theme}
            tone="gold"
            label={`${stats.currentStreak}d streak`}
          />
        </View>
      </GlassCard>

      {/* Guest Google Cloud Backup CTA (if guest) */}
      {isUpdateAvailable && (
        <GlassCard
          theme={theme}
          level="G1"
          tint="mint"
          radius={RADII.card}
          contentStyle={[styles.cardInner, { gap: 10 }]}
        >
          <View style={{ gap: 4 }}>
            <Text style={[TYPOGRAPHY.overline, { color: theme.emeraldDeep }]}>NEW UPDATE AVAILABLE</Text>
            <Text style={[TYPOGRAPHY.cardTitle, { color: theme.textPrimary }]}>
              NoorFlow {latestVerNormalized ? `v${latestVerNormalized}` : 'Latest Version'}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: theme.textSecondary }]}>
              {appReleasePolicy?.updateMessage?.trim() || `Update from installed v${APP_VERSION_NAME} to get the latest release.`}
            </Text>
          </View>
          <GlassButton
            theme={theme}
            variant="primary"
            icon="cloud-download-outline"
            label="Update App Now"
            onPress={() => {
              const targetUrl = appReleasePolicy?.updateUrl?.trim() || DEFAULT_APK_UPDATE_URL;
              Linking.openURL(targetUrl).catch(() => {});
            }}
          />
        </GlassCard>
      )}

      {isGuest && (
        <GlassCard
          theme={theme}
          level="G1"
          tint="mint"
          radius={RADII.card}
          contentStyle={[styles.cardInner, { gap: 12 }]}
        >
          <View style={{ gap: 4 }}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: theme.textPrimary }]}>
              Login into your Google Account
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: theme.textSecondary }]}>
              Back up prayers, streaks & Tasbih across reinstalls.
            </Text>
          </View>
          <GlassButton
            theme={theme}
            variant="primary"
            icon="cloud-upload-outline"
            label="Login into your Google Account"
            loadingLabel="Linking Google Account…"
            loading={linkingGoogle}
            onPress={handleLinkGoogle}
          />
        </GlassCard>
      )}

      {/* Istiqamah Streak Card (Stitch 5 numbered step circles + Explore avatars and rings pill) */}
      <GlassCard
        theme={theme}
        level="G1"
        tint={theme.isDark ? 'emeraldGold' : 'none'}
        radius={RADII.card}
        contentStyle={styles.cardInner}
      >
        <View style={styles.streakTop}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[TYPOGRAPHY.overline, { color: theme.isDark ? theme.emeraldDeep : theme.goldText }]}>
              ISTIQAMAH
            </Text>
            <Text
              style={[TYPOGRAPHY.cardTitle, TYPOGRAPHY.tabular, { color: theme.inkPrimary, marginTop: 3 }]}
              numberOfLines={2}
            >
              {stats.istiqamahProgress} of 5 days to Gold Crescent
            </Text>
          </View>
          <AvatarBadge
            emblemId={profile.emblemId}
            size={48}
            goldRing={stats.goldCrescentUnlocked || isAdmin}
            seasonTierIndex={mySeasonRank.tierIndex}
            trialStartedAt={profile.avatarTrialStartedAt}
            nowMs={now.getTime()}
            allowAdminUnlock={isAdmin}
          />
        </View>

        <View style={{ marginVertical: 14 }}>
          {theme.isDark ? (
            <ProgressTrack
              theme={theme}
              progress={stats.istiqamahProgress / 5}
              steps={5}
              completedSteps={stats.istiqamahProgress}
              tone="gold"
            />
          ) : (
            <View style={styles.istiqamahStepsRow}>
              {[1, 2, 3, 4, 5].map((step) => {
                const done = step <= stats.istiqamahProgress;
                return (
                  <View key={step} style={styles.istiqamahStepWrap}>
                    <View
                      style={[
                        styles.istiqamahCircle,
                        done
                          ? {
                              backgroundColor: theme.primary,
                              borderColor: theme.primary,
                            }
                          : getGlassSurfaceStyle(theme, 'clear'),
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: '800',
                          color: done ? '#FFFFFF' : theme.textMuted,
                          fontVariant: ['tabular-nums'],
                        }}
                      >
                        {step}
                      </Text>
                    </View>
                    {step < 5 && (
                      <View
                        style={[
                          styles.istiqamahConnector,
                          {
                            backgroundColor:
                              step < stats.istiqamahProgress
                                ? theme.primary
                                : 'rgba(184, 59, 102, 0.16)',
                          },
                        ]}
                      />
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <GlassButton
          theme={theme}
          variant="secondary"
          label="Explore avatars and rings"
          onPress={() => onOpenSubModal('avatars')}
        />
      </GlassCard>

      {/* Two Quick-Action Tiles Side by Side: Invite Family & My Masjid */}
      <View style={styles.sideBySideRow}>
        <GlassCard
          theme={theme}
          level="G1"
          tint={theme.isDark ? 'mint' : 'none'}
          radius={RADII.card}
          style={styles.halfTile}
          contentStyle={styles.halfTileInner}
          onPress={() => onOpenSubModal('invite')}
        >
          <View
            style={[
              styles.tileIcon,
              theme.isDark
                ? {
                    backgroundColor: theme.emeraldTint,
                    borderWidth: 1,
                    borderColor: 'rgba(255, 255, 255, 0.24)',
                  }
                : getGlassSurfaceStyle(theme, 'neuTile'),
              !theme.isDark && { borderRadius: 18, width: 36, height: 36 },
            ]}
          >
            <Ionicons name="share-social-outline" size={18} color={theme.isDark ? theme.emeraldText : theme.primary} />
          </View>
          <Text
            style={[TYPOGRAPHY.cardTitle, styles.tileTitle, { color: theme.inkPrimary }]}
            numberOfLines={2}
          >
            {tr(lang, 'inviteFamily')}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: theme.textSecondary }]} numberOfLines={1}>
            Share NoorFlow
          </Text>
        </GlassCard>

        <GlassCard
          theme={theme}
          level="G1"
          tint={theme.isDark ? 'lavender' : 'none'}
          radius={RADII.card}
          style={styles.halfTile}
          contentStyle={styles.halfTileInner}
          onPress={() => onOpenSubModal('masjid')}
        >
          <View
            style={[
              styles.tileIcon,
              theme.isDark
                ? {
                    backgroundColor: theme.lavenderLight,
                    borderWidth: 1,
                    borderColor: 'rgba(255, 255, 255, 0.24)',
                  }
                : getGlassSurfaceStyle(theme, 'neuTile'),
              !theme.isDark && { borderRadius: 18, width: 36, height: 36 },
            ]}
          >
            <Ionicons name="business-outline" size={18} color={theme.isDark ? '#C4B5FD' : theme.primary} />
          </View>
          <Text
            style={[TYPOGRAPHY.cardTitle, styles.tileTitle, { color: theme.inkPrimary }]}
            numberOfLines={2}
          >
            {tr(lang, 'chooseMasjid')}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: theme.textSecondary }]} numberOfLines={1}>
            {activeMasjid.name}
          </Text>
        </GlassCard>
      </View>

      {/* SECTION 1: PROFILE & ACTIVITY */}
      <Text style={[styles.sectionEyebrow, { color: theme.isDark ? theme.textSecondary : theme.goldText }]}>
        PROFILE &amp; ACTIVITY
      </Text>
      <GlassCard
        theme={theme}
        level="G1"
        tint="none"
        radius={RADII.card}
        contentStyle={styles.groupedInner}
      >
        <ListRow
          theme={theme}
          icon="time-outline"
          iconColor={theme.isDark ? theme.emeraldText : theme.goldText}
          title={tr(lang, 'mosqueSchedule')}
          badge="Active"
          badgeTone="success"
          subtitle={`${activeMasjid.name} · Live board`}
          onPress={() => onOpenSubModal('schedule')}
        />
      </GlassCard>

      {/* SECTION 2: APP EXPERIENCE */}
      <Text style={[styles.sectionEyebrow, { color: theme.isDark ? theme.textSecondary : theme.goldText }]}>
        APP EXPERIENCE
      </Text>
      <GlassCard
        theme={theme}
        level="G1"
        tint="none"
        radius={RADII.card}
        contentStyle={styles.groupedInner}
      >
        <ListRow
          theme={theme}
          icon="settings-outline"
          iconColor={theme.isDark ? theme.emeraldText : theme.purple}
          title={tr(lang, 'appSettings')}
          badge={langLabel}
          badgeTone="lavender"
          subtitle="Sound, haptics & prayer alerts"
          onPress={() => onOpenSubModal('settings')}
        />
        <View style={dividerStyle} />

        <ListRow
          theme={theme}
          icon="cloud-download-outline"
          iconColor={theme.isDark ? theme.emeraldText : theme.success}
          title={isUpdateAvailable ? 'New Update Available' : 'App Updates'}
          badge={isUpdateAvailable ? (latestVerNormalized ? `v${latestVerNormalized}` : 'New') : `v${APP_VERSION_NAME}`}
          badgeTone={isUpdateAvailable ? 'success' : 'secondary'}
          subtitle={
            checkingUpdate
              ? 'Checking for updates…'
              : isUpdateAvailable
                ? `Tap to update from v${APP_VERSION_NAME}`
                : `Build ${APP_VERSION_CODE} · Tap to check for updates`
          }
          onPress={handleCheckAppUpdate}
        />
      </GlassCard>

      {/* SECTION 3: ACCOUNT SECURITY */}
      <Text style={[styles.sectionEyebrow, { color: theme.isDark ? theme.textSecondary : theme.goldText }]}>
        ACCOUNT SECURITY
      </Text>
      <GlassCard
        theme={theme}
        level="G1"
        tint="none"
        radius={RADII.card}
        contentStyle={styles.bottomGroupInner}
      >
        <ListRow
          theme={theme}
          icon="trash-outline"
          title={isGuest ? 'Clear Guest Data' : tr(lang, 'deleteAccount')}
          badge="PERMANENT"
          badgeTone="danger"
          subtitle={
            isGuest
              ? 'Erase local progress on this device'
              : 'Review terms & erase prayer data'
          }
          danger
          compact
          tintedDangerRow
          onPress={() => onOpenSubModal('delete')}
        />
      </GlassCard>

      {/* Separate Full-Width Sign Out · Slide-Protected Glass Button */}
      {!isGuest && (
        <GlassCard
          theme={theme}
          level="G1"
          tint="none"
          radius={RADII.card}
          contentStyle={styles.logoutCardInner}
          onPress={() => onOpenSubModal('logout')}
        >
          <View style={styles.logoutBtnRow}>
            <Ionicons name="log-out-outline" size={18} color={theme.inkPrimary} />
            <Text style={[TYPOGRAPHY.cardTitle, { color: theme.inkPrimary }]}>
              Sign Out · Slide-Protected
            </Text>
          </View>
        </GlassCard>
      )}
    </Animated.ScrollView>
  );
});

const styles = StyleSheet.create({
  scrollContent: {
    padding: SPACING.screenPadding,
    paddingBottom: 112,
    gap: SPACING.cardGap,
  },
  heroCardInner: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarGlowWrap: {
    width: 78,
    height: 78,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarGlowSvg: {
    position: 'absolute',
  },
  profileMetaCol: {
    flex: 1,
    minWidth: 0,
  },
  emblemLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  editCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cardInner: {
    padding: SPACING.lg,
  },
  streakTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sideBySideRow: {
    flexDirection: 'row',
    gap: SPACING.cardGap,
  },
  halfTile: {
    flex: 1,
    minWidth: 0,
  },
  halfTileInner: {
    padding: SPACING.md,
    gap: 4,
    minHeight: 114,
    justifyContent: 'flex-start',
  },
  tileTitle: {
    fontSize: 14.5,
    lineHeight: 19,
  },
  tileIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  groupedInner: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: 6,
  },
  bottomGroupInner: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
  },
  sectionEyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    paddingHorizontal: 4,
    marginTop: 4,
    marginBottom: -4,
  },
  istiqamahStepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  istiqamahStepWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  istiqamahCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  istiqamahConnector: {
    flex: 1,
    height: 2,
    borderRadius: 1,
    marginHorizontal: 4,
  },
  logoutCardInner: {
    paddingVertical: 14,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
