import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNoorFlow, useNoorFlowOverlays } from '../context/NoorFlowContext';
import { AvatarBadge } from './AvatarBadge';
import { RankTierBadge } from './RankTierBadge';
import { AmbientAuraBackdrop } from './AmbientAuraBackdrop';
import { getGlassSurfaceStyle, LiquidGlassCard } from './LiquidGlassCard';
import { GenieWarpContainer, useGenieModalWarp } from './GenieWarpView';
import { computeSeasonalRank, SEASON_TIER_DEFS } from '../utils/prayerTimes';

const RankingSystemModalInner: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const { theme, setRankingModalOpen, leaderboard, profile, now, isAdmin, updateProfile } = useNoorFlow();
  const { rankingGenieOrigin, rankingGenieKey } = useNoorFlowOverlays();
  const {
    hasGenieOpen,
    warpPhase,
    warpKey,
    requestClose,
    handleWarpComplete,
  } = useGenieModalWarp(rankingGenieKey, () => setRankingModalOpen(false));

  const sheetOpacity = useRef(new Animated.Value(hasGenieOpen ? 1 : 0.65)).current;
  const sheetSlideY = useRef(new Animated.Value(hasGenieOpen ? 0 : 22)).current;

  useEffect(() => {
    if (hasGenieOpen) {
      sheetOpacity.setValue(1);
      sheetSlideY.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.timing(sheetOpacity, {
        toValue: 1,
        duration: 125,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(sheetSlideY, {
        toValue: 0,
        duration: 135,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [hasGenieOpen, sheetOpacity, sheetSlideY]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      requestClose();
      return true;
    });
    return () => sub.remove();
  }, [requestClose]);

  const myRank = useMemo(() => computeSeasonalRank(profile, now), [profile, now]);
  const currentDef = SEASON_TIER_DEFS[myRank.tierIndex] || SEASON_TIER_DEFS[0];
  const sortedByStars = useMemo(
    () =>
      [...leaderboard].sort(
        (a, b) => b.seasonalRank.totalStars - a.seasonalRank.totalStars
      ),
    [leaderboard]
  );

  return (
    <GenieWarpContainer
      warpPhase={warpPhase}
      warpKey={warpKey}
      origin={rankingGenieOrigin}
      style={styles.rootOverlay}
      onWarpComplete={handleWarpComplete}
    >
      <Animated.View
        style={[
          styles.backdrop,
          {
            backgroundColor: theme.isDark ? '#161311' : '#FFF5F8',
            opacity: sheetOpacity,
            transform: [{ translateY: sheetSlideY }],
          },
        ]}
      >
        <AmbientAuraBackdrop isDark={theme.isDark} />
        <View style={styles.backdrop}>
          <View
            style={[
              styles.sheet,
              {
                paddingTop: Math.max(insets.top, 14) + 6,
                paddingBottom: Math.max(insets.bottom, 10),
              },
            ]}
          >
            <View style={styles.headerRow}>
              <TouchableOpacity
                onPress={requestClose}
              activeOpacity={0.78}
              style={[
                styles.closeCircle,
                getGlassSurfaceStyle(theme, theme.isDark ? 'clear' : 'neuControl'),
              ]}
            >
              <Ionicons name="close" size={18} color={theme.inkPrimary} />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.titleLine}>
                <Ionicons name="trophy-outline" size={13} color={theme.goldText} />
                <Text style={[styles.eyebrow, { color: theme.goldText }]}>SEASONAL RANKING SYSTEM</Text>
              </View>
              <Text style={[styles.title, { color: theme.inkPrimary }]} numberOfLines={1}>
                {myRank.seasonLabel} (Season {myRank.seasonNumber})
              </Text>
            </View>
            <View
              style={[
                styles.starRulePill,
                getGlassSurfaceStyle(theme, theme.isDark ? 'emeraldTint' : 'neuControl'),
                { borderWidth: 1 },
              ]}
            >
              <Text style={[styles.starRuleText, { color: theme.isDark ? theme.emeraldText : theme.primary }]}>
                1 Namaz = 1 ★
              </Text>
            </View>
          </View>

          <Text style={[styles.tierSummary, { color: theme.textSecondary }]}>
            Bronze → Silver → Gold → Diamond → Heroic → Master → Grandmaster → Ace → Conqueror → Ultra Conqueror → Unbelievable (Resets every 2 months)
          </Text>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
            <LiquidGlassCard
              theme={theme}
              level="G2"
              variant="warmPearl"
              radius={24}
              style={{ marginBottom: 16 }}
              contentStyle={{ padding: 16 }}
            >
              <View style={styles.yourRankTop}>
                <View style={styles.rankBadgeRow}>
                  <View
                    style={[
                      styles.rankTileBox,
                      getGlassSurfaceStyle(theme, theme.isDark ? 'clear' : 'neuTile'),
                    ]}
                  >
                    <RankTierBadge tierIndex={myRank.tierIndex} size={40} showAura />
                  </View>
                  <View>
                    <Text style={[styles.yourRankLabel, { color: theme.goldText }]}>
                      YOUR RANK
                    </Text>
                    <Text style={[styles.yourRankName, { color: theme.inkPrimary }]}>{myRank.tierName}</Text>
                    <Text style={[styles.yourStars, { color: theme.textSecondary }]}>
                      {myRank.totalStars} Season ★ Earned
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.resetPill,
                    getGlassSurfaceStyle(theme, theme.isDark ? 'clear' : 'neuControl'),
                  ]}
                >
                  <Text style={[styles.resetLabel, { color: theme.goldText }]}>
                    Season Reset
                  </Text>
                  <Text style={[styles.resetDays, { color: theme.inkPrimary, fontVariant: ['tabular-nums'] }]}>
                    {myRank.daysRemaining}d left
                  </Text>
                </View>
              </View>

              <View style={styles.nextTierRow}>
                <Text style={[styles.nextTierText, { color: theme.textSecondary }]}>
                  Next Tier: {myRank.nextTierName || 'Max Rank'}
                </Text>
                <Text style={[styles.nextTierText, { color: theme.inkPrimary, fontVariant: ['tabular-nums'] }]}>
                  {myRank.starsInTier} / {myRank.starsPerTier} ★
                </Text>
              </View>

              <View style={styles.starsBar}>
                {Array.from({ length: Math.min(myRank.starsPerTier, 6) }).map((_, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.starSlot,
                      idx < myRank.starsInTier
                        ? getGlassSurfaceStyle(theme, theme.isDark ? 'champagneTint' : 'neuTile')
                        : getGlassSurfaceStyle(theme, 'clear'),
                      idx < myRank.starsInTier && !theme.isDark
                        ? { backgroundColor: 'rgba(255, 248, 236, 0.96)', borderColor: 'rgba(246, 224, 182, 0.85)' }
                        : null,
                    ]}
                  >
                    <Ionicons
                      name={idx < myRank.starsInTier ? 'star' : 'star-outline'}
                      size={16}
                      color={idx < myRank.starsInTier ? (theme.isDark ? theme.gold : theme.goldText) : theme.textMuted}
                    />
                  </View>
                ))}
              </View>
            </LiquidGlassCard>

            <Text style={[styles.sectionTitle, { color: theme.inkPrimary }]}>
              Community Ranks ({sortedByStars.length} Members)
            </Text>
            <View style={{ gap: 8, marginBottom: 16 }}>
              {sortedByStars.map((m, idx) => {
                const sr = m.seasonalRank;
                const isHighTier = sr.tierIndex >= 9;
                const isWarmTier = sr.tierIndex <= 2 || m.isCurrentUser;
                return (
                  <View
                    key={m.id}
                    style={[
                      styles.memberRow,
                      m.isCurrentUser
                        ? theme.isDark
                          ? getGlassSurfaceStyle(theme, 'champagneTint')
                          : {
                              backgroundColor: 'rgba(255, 248, 236, 0.96)',
                              borderColor: 'rgba(246, 224, 182, 0.85)',
                            }
                        : getGlassSurfaceStyle(theme, theme.isDark ? 'crystal' : 'warmPearl'),
                    ]}
                  >
                    <Text style={[styles.rankNum, { color: idx < 3 ? theme.goldText : theme.textMuted }]}>
                      #{idx + 1}
                    </Text>
                    <AvatarBadge
                      emblemId={m.emblemId}
                      size={32}
                      goldRing={m.goldCrescentUnlocked}
                      seasonTierIndex={sr.tierIndex}
                      trialStartedAt={m.avatarTrialStartedAt}
                      nowMs={now.getTime()}
                      allowAdminUnlock={Boolean(m.isAdmin) || (Boolean(m.isCurrentUser) && isAdmin)}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.memberName, { color: theme.inkPrimary }]}>
                        {m.name} {m.isCurrentUser ? '(You)' : ''}
                      </Text>
                      <Text style={[styles.memberSub, { color: theme.textMuted }]}>
                        ★ {sr.totalStars} Stars · {sr.starsInTier}/{sr.starsPerTier} to{' '}
                        {sr.nextTierName || 'Max'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.tierChip,
                        getGlassSurfaceStyle(theme, 'clear'),
                        !theme.isDark &&
                          (isHighTier
                            ? { backgroundColor: 'rgba(184, 59, 102, 0.10)', borderColor: 'rgba(184, 59, 102, 0.20)' }
                            : isWarmTier
                              ? { backgroundColor: theme.secondary95, borderColor: 'rgba(142, 75, 99, 0.20)' }
                              : null),
                      ]}
                    >
                      <RankTierBadge tierIndex={sr.tierIndex} size={18} showAura={false} />
                      <Text
                        style={[
                          styles.tierChipText,
                          {
                            color: !theme.isDark
                              ? isHighTier
                                ? theme.primary
                                : isWarmTier
                                  ? theme.goldText
                                  : theme.textSecondary
                              : theme.goldText,
                          },
                        ]}
                      >
                        {sr.tierName}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: isAdmin ? 4 : 10 }}>
              <Text style={[styles.sectionTitle, { color: theme.inkPrimary, marginBottom: 0 }]}>
                Full Tier Path (Bronze I → Unbelievable)
              </Text>
              {isAdmin && profile.adminRankOverrideTierIndex !== null && (
                <TouchableOpacity
                  onPress={() => {
                    void updateProfile({ adminRankOverrideTierIndex: null });
                  }}
                  style={[
                    styles.tierChip,
                    getGlassSurfaceStyle(theme, theme.isDark ? 'emeraldTint' : 'neuControl'),
                  ]}
                >
                  <Text style={[styles.tierChipText, { color: theme.isDark ? theme.emeraldText : theme.inkPrimary }]}>
                    Auto (Earned)
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            {isAdmin && (
              <Text style={[styles.tierSummary, { color: theme.goldText, marginBottom: 10 }]}>
                👑 Admin Mode: Tap any rank below to equip it on your profile immediately.
              </Text>
            )}
            <View style={styles.tierGrid}>
              {SEASON_TIER_DEFS.map((t, idx) => {
                const isCurrent = t.name === myRank.tierName;
                const cardStyle = [
                  styles.tierCard,
                  getGlassSurfaceStyle(
                    theme,
                    isCurrent
                      ? theme.isDark
                        ? 'champagneTint'
                        : 'equipped'
                      : theme.isDark
                        ? 'crystal'
                        : 'warmPearl'
                  ),
                  isCurrent && { borderWidth: 1.5 },
                ];
                const cardBody = (
                  <>
                    <RankTierBadge tierIndex={idx} size={36} showAura />
                    <Text
                      style={[
                        styles.tierName,
                        { color: theme.isDark ? (isCurrent ? theme.inkPrimary : theme.textSecondary) : theme.inkPrimary },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}
                    >
                      {t.name}
                    </Text>
                    <Text style={[styles.tierReq, { color: theme.isDark ? (isCurrent ? theme.inkPrimary : theme.textMuted) : theme.textSecondary }]}>
                      {t.minStars} ★ · {t.starsToNext ? `+${t.starsToNext} ★` : 'Max'}
                    </Text>
                    {isAdmin && (
                      <Text
                        style={{
                          fontSize: 9.5,
                          fontWeight: '800',
                          color: isCurrent ? theme.goldText : (theme.isDark ? theme.inkPrimary : theme.textSecondary),
                          marginTop: 1,
                        }}
                      >
                        {isCurrent ? 'EQUIPPED' : 'TAP TO EQUIP'}
                      </Text>
                    )}
                  </>
                );
                if (isAdmin) {
                  return (
                    <TouchableOpacity
                      key={t.name}
                      activeOpacity={0.78}
                      onPress={() => {
                        void updateProfile({ adminRankOverrideTierIndex: idx });
                      }}
                      style={cardStyle}
                    >
                      {cardBody}
                    </TouchableOpacity>
                  );
                }
                return (
                  <View key={t.name} style={cardStyle}>
                    {cardBody}
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Animated.View>
  </GenieWarpContainer>
  );
});

export const RankingSystemModal: React.FC = React.memo(() => {
  const { rankingModalOpen } = useNoorFlowOverlays();
  if (!rankingModalOpen) return null;
  return <RankingSystemModalInner />;
});

const styles = StyleSheet.create({
  rootOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 85,
    elevation: 20,
  },
  backdrop: { flex: 1 },
  sheet: { flex: 1, width: '100%', paddingHorizontal: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  closeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  title: { fontSize: 17, fontWeight: '700' },
  starRulePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  starRuleText: { fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tierSummary: { fontSize: 11.5, fontWeight: '600', lineHeight: 16, marginBottom: 12 },
  yourRankCard: { borderRadius: 18, borderWidth: 1, padding: 14, marginBottom: 16 },
  yourRankTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  rankBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rankTileBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yourRankLabel: { fontSize: 10.5, fontWeight: '800' },
  yourRankName: { fontSize: 18, fontWeight: '800' },
  yourStars: { fontSize: 12, fontWeight: '800' },
  resetPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1, alignItems: 'flex-end' },
  resetLabel: { fontSize: 10.5, fontWeight: '700' },
  resetDays: { fontSize: 13, fontWeight: '800' },
  nextTierRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  nextTierText: { fontSize: 12, fontWeight: '700' },
  starsBar: { flexDirection: 'row', gap: 8 },
  starSlot: { flex: 1, height: 30, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  memberRow: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 14, borderWidth: 1, gap: 8 },
  rankNum: { fontSize: 12, fontWeight: '800', width: 24 },
  avCircle: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  memberName: { fontSize: 13.5, fontWeight: '800' },
  memberSub: { fontSize: 11.5, fontWeight: '700' },
  tierChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  tierChipText: { fontSize: 11, fontWeight: '700' },
  tierGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tierCard: {
    width: '31.5%',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    gap: 3,
  },
  tierName: { fontSize: 12, fontWeight: '800' },
  tierReq: { fontSize: 11, fontWeight: '700' },
});
