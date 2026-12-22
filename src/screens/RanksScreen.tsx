import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, RadialGradient, Stop } from 'react-native-svg';
import { useNoorFlow, useNoorFlowTab } from '../context/NoorFlowContext';
import { useGlassScrollY } from '../context/GlassBlurContext';
import { AvatarBadge } from '../components/AvatarBadge';
import { MosqueProofSection } from '../components/MosqueProofSection';
import { getGlassSurfaceStyle, LiquidGlassCard } from '../components/LiquidGlassCard';
import { SegmentedControl } from '../components/GlassPrimitives';
import { GLASS_LEVELS } from '../theme/theme';
import { tr } from '../data/i18n';
import { getLeaderDailyQuote, getWeekBounds } from '../utils/prayerTimes';

const AnimatedFlameEmblem: React.FC<{ active: boolean }> = React.memo(({ active }) => {
  const flicker = useRef(new Animated.Value(0)).current;
  const spark = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      flicker.setValue(0.3);
      spark.setValue(0);
      return;
    }
    const fLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(flicker, {
          toValue: 1,
          duration: 520,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(flicker, {
          toValue: 0.3,
          duration: 420,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(flicker, {
          toValue: 0.85,
          duration: 460,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(flicker, {
          toValue: 0,
          duration: 500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const sLoop = Animated.loop(
      Animated.timing(spark, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      })
    );

    fLoop.start();
    sLoop.start();
    return () => {
      fLoop.stop();
      sLoop.stop();
    };
  }, [active, flicker, spark]);

  const flameScaleY = flicker.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.12] });
  const flameScaleX = flicker.interpolate({ inputRange: [0, 1], outputRange: [1.03, 0.94] });
  const flameTilt = flicker.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-4deg', '3deg', '-2deg'] });
  const glowScale = flicker.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.24] });
  const glowOpacity = flicker.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] });

  const sparkY = spark.interpolate({ inputRange: [0, 1], outputRange: [4, -14] });
  const sparkOpacity = spark.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.95, 0] });

  return (
    <View style={styles.flameWrap}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.flameHalo,
          { opacity: glowOpacity, transform: [{ scale: glowScale }] },
        ]}
      >
        <Svg width={44} height={44} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="flame_halo" cx="50%" cy="55%" r="50%">
              <Stop offset="0%" stopColor="#F97316" stopOpacity="0.65" />
              <Stop offset="60%" stopColor="#FBBF24" stopOpacity="0.2" />
              <Stop offset="100%" stopColor="#F97316" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="50" cy="55" r="46" fill="url(#flame_halo)" />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={{
          transform: [{ scaleY: flameScaleY }, { scaleX: flameScaleX }, { rotate: flameTilt }],
        }}
      >
        <Svg width={30} height={34} viewBox="0 0 64 72">
          <Defs>
            <SvgGrad id="flame_outer" x1="50%" y1="5%" x2="50%" y2="95%">
              <Stop offset="0%" stopColor="#FACC15" />
              <Stop offset="45%" stopColor="#F97316" />
              <Stop offset="100%" stopColor="#DC2626" />
            </SvgGrad>
            <SvgGrad id="flame_core" x1="50%" y1="15%" x2="50%" y2="95%">
              <Stop offset="0%" stopColor="#FEF9C3" />
              <Stop offset="100%" stopColor="#F59E0B" />
            </SvgGrad>
          </Defs>
          <Path
            d="M34 4 C34 17 48 24 49 39 C50 53 41 64 31 64 C18 64 11 53 13 38 C14 29 19 23 23 19 C22 25 26 28 26 28 C25 18 29 10 34 4 Z"
            fill="url(#flame_outer)"
          />
          <Path
            d="M32 25 C32 34 40 38 40 48 C40 56 35 61 30 61 C24 61 20 55 21 47 C22 40 27 36 32 25 Z"
            fill="url(#flame_core)"
          />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.emberDot,
          { opacity: sparkOpacity, transform: [{ translateY: sparkY }] },
        ]}
      />
    </View>
  );
});

export const RanksScreen: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const scrollY = useGlassScrollY();
  const { theme, now, profile, isAdmin, leaderboard, setChatModalOpen, setRankingModalOpen } = useNoorFlow();
  const { activeTab } = useNoorFlowTab();
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [scoreInfoOpen, setScoreInfoOpen] = useState(false);
  const lang = profile.language;

  const sorted = useMemo(
    () =>
      [...leaderboard].sort((a, b) =>
        period === 'weekly'
          ? b.weeklyPoints - a.weeklyPoints ||
            b.prevWeeklyPoints - a.prevWeeklyPoints ||
            b.allTimePoints - a.allTimePoints
          : b.monthlyPoints - a.monthlyPoints ||
            b.prevMonthlyPoints - a.prevMonthlyPoints ||
            b.allTimePoints - a.allTimePoints
      ),
    [leaderboard, period]
  );
  const topMember = sorted[0];
  const nowMs = now.getTime();
  const weekBounds = getWeekBounds(now);
  const monthLabel = now.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  const dailyLeaderQuote = getLeaderDailyQuote(now, period);
  const topLeaderPts = topMember
    ? period === 'weekly'
      ? topMember.weeklyPoints
      : topMember.monthlyPoints
    : 0;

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
      <View style={styles.headerRow}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text
            style={[
              styles.title,
              {
                color: theme.inkPrimary,
                fontSize: 22,
                fontWeight: '700',
                letterSpacing: -0.4,
              },
            ]}
            numberOfLines={1}
          >
            {lang === 'en' ? 'Community' : tr(lang, 'communityLeaderboard')}
          </Text>
          <TouchableOpacity
            onPress={() => setScoreInfoOpen((v) => !v)}
            delayPressIn={0}
            hitSlop={10}
            accessibilityLabel="Leaderboard scoring info"
            style={[
              styles.infoIconBtn,
              getGlassSurfaceStyle(theme, theme.isDark ? 'clear' : 'neuControl'),
            ]}
          >
            <Ionicons name="information-circle-outline" size={16} color={theme.inkPrimary} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[
            styles.chatBtn,
            getGlassSurfaceStyle(theme, theme.isDark ? 'crystal' : 'neuControl'),
            {
              borderRadius: 999,
              paddingHorizontal: 13,
              paddingVertical: 8,
              shadowColor: GLASS_LEVELS.G1.shadowColor,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: theme.isDark ? GLASS_LEVELS.G1.shadowOpacityDark : 0.08,
              shadowRadius: 14,
            },
          ]}
          onPress={() => setChatModalOpen(true)}
          delayPressIn={0}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          activeOpacity={0.75}
        >
          <Ionicons name="chatbubbles-outline" size={14} color={theme.isDark ? theme.inkPrimary : theme.primary} />
          <Text style={[styles.chatBtnText, { color: theme.inkPrimary }]}>
            {lang === 'en' ? 'Chat & Members' : 'Members & Public Chat →'}
          </Text>
        </TouchableOpacity>
      </View>

      {scoreInfoOpen && (
        <LiquidGlassCard theme={theme} variant="crystal" radius={14} contentStyle={{ paddingHorizontal: 12, paddingVertical: 9 }}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textSecondary, lineHeight: 17 }}>
            Namaz & Sunnah Ranks: +10 pts Jamaat, +5 pts Qaza · Tasbih ranked separately
          </Text>
        </LiquidGlassCard>
      )}

      <SegmentedControl
        theme={theme}
        value={period}
        onChange={setPeriod}
        options={[
          { key: 'weekly', label: tr(lang, 'weekly'), icon: 'calendar-outline' },
          { key: 'monthly', label: tr(lang, 'monthly'), icon: 'calendar' },
        ]}
      />

      <View style={[styles.infoBar, getGlassSurfaceStyle(theme, 'warmPearl'), { borderRadius: 20 }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={{ fontSize: 13.5, fontWeight: '700', color: theme.inkPrimary }}
            numberOfLines={1}
          >
            {period === 'weekly' ? 'Weekly Top 10 & Ranks' : 'Monthly Top 10 & Ranks'}
          </Text>
          <Text
            style={{ fontSize: 11.5, fontWeight: '600', color: theme.textSecondary, marginTop: 2 }}
            numberOfLines={1}
          >
            {period === 'weekly' ? weekBounds.label : monthLabel}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setRankingModalOpen(true)}
          activeOpacity={0.78}
          style={[
            getGlassSurfaceStyle(theme, theme.isDark ? 'clear' : 'neuControl'),
            {
              flexShrink: 0,
              paddingHorizontal: 11,
              paddingVertical: 6,
              borderRadius: 999,
            },
          ]}
        >
          <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.isDark ? theme.goldText : theme.primary }}>
            Seasonal Tiers →
          </Text>
        </TouchableOpacity>
      </View>

      {/* Unified Top 10 Leaders Card: #1 Quote on top + compact horizontal rows #1..#10 */}
      <LiquidGlassCard theme={theme} level="G2" variant="warmPearl" radius={24} contentStyle={{ padding: 16 }}>
        <View style={styles.listHeader}>
          <View>
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.goldText, letterSpacing: 0.7 }}>
              {period === 'weekly' ? `WEEKLY LEADERS · ${weekBounds.label.toUpperCase()}` : `MONTHLY LEADERS · ${monthLabel.toUpperCase()}`}
            </Text>
            <Text style={[styles.listTitle, { color: theme.inkPrimary, fontSize: 18, fontWeight: '700', marginTop: 2 }]}>
              {period === 'weekly' ? 'Top 10 Leaders' : 'Monthly Top 10'}
            </Text>
          </View>
          <View
            style={[
              getGlassSurfaceStyle(theme, theme.isDark ? 'clear' : 'neuControl'),
              { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
            ]}
          >
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.textSecondary, fontVariant: ['tabular-nums'] }}>
              {sorted.length} members
            </Text>
          </View>
        </View>

        {topMember && (
          <View
            style={[
              styles.quoteStrip,
              getGlassSurfaceStyle(theme, theme.isDark ? 'clear' : 'warmPearl'),
              {
                marginTop: 4,
                marginBottom: 12,
                borderRadius: 16,
                backgroundColor: theme.isDark ? undefined : 'rgba(255, 248, 236, 0.96)',
                borderColor: theme.isDark ? undefined : 'rgba(246, 224, 182, 0.85)',
              },
            ]}
          >
            <View
              style={[
                getGlassSurfaceStyle(theme, theme.isDark ? 'clear' : 'neuTile'),
                { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
              ]}
            >
              <AnimatedFlameEmblem active={activeTab === 'ranks'} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.goldText, marginBottom: 1 }} numberOfLines={1}>
                👑 #1 {topMember.name}
              </Text>
              <Text style={[styles.leaderQuoteText, { color: theme.textSecondary }]} numberOfLines={2}>
                “{dailyLeaderQuote}”
              </Text>
            </View>
          </View>
        )}

        <View style={{ gap: 7 }}>
          {sorted.slice(0, 10).map((m, idx) => {
            const pts = period === 'weekly' ? m.weeklyPoints : m.monthlyPoints;
            const rankLabel = idx === 0 ? '👑 #1' : idx === 1 ? '🥈 #2' : idx === 2 ? '🥉 #3' : `#${idx + 1}`;
            const rowTint = m.isCurrentUser
              ? theme.isDark
                ? getGlassSurfaceStyle(theme, 'emeraldTint')
                : {
                    backgroundColor: 'rgba(255, 240, 245, 0.94)',
                    borderColor: 'rgba(184, 59, 102, 0.22)',
                  }
              : idx === 0
                ? theme.isDark
                  ? getGlassSurfaceStyle(theme, 'champagneTint')
                  : {
                      backgroundColor: 'rgba(255, 248, 236, 0.96)',
                      borderColor: 'rgba(246, 224, 182, 0.85)',
                    }
                : getGlassSurfaceStyle(theme, 'clear');

            return (
              <TouchableOpacity
                key={m.id}
                onPress={() => setChatModalOpen(true)}
                delayPressIn={0}
                activeOpacity={0.78}
                style={[styles.memberRowCompact, rowTint]}
              >
                <Text
                  style={[
                    styles.compactRankNum,
                    idx < 3 && { width: 38 },
                    {
                      color: m.isCurrentUser && !theme.isDark
                        ? theme.primary
                        : idx === 0
                          ? theme.goldText
                          : theme.textSecondary,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {rankLabel}
                </Text>

                <AvatarBadge
                  emblemId={m.emblemId}
                  size={30}
                  goldRing={m.goldCrescentUnlocked}
                  seasonTierIndex={m.seasonalRank.tierIndex}
                  trialStartedAt={m.avatarTrialStartedAt}
                  nowMs={nowMs}
                  allowAdminUnlock={Boolean(m.isAdmin) || (Boolean(m.isCurrentUser) && isAdmin)}
                  active={activeTab === 'ranks'}
                />

                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    style={[
                      styles.memberName,
                      {
                        color: m.isCurrentUser && !theme.isDark ? theme.primary : theme.textPrimary,
                        fontSize: 13.5,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {m.name}
                    {m.isCurrentUser ? (
                      <Text style={{ color: theme.isDark ? theme.emeraldDeep : theme.primary, fontSize: 11.5, fontWeight: '800' }}> · You</Text>
                    ) : null}
                  </Text>
                  <Text style={{ fontSize: 10.5, color: theme.textSecondary, fontWeight: '600' }} numberOfLines={1}>
                    {m.streak}d streak · {m.seasonalRank.tierName} (★ {m.seasonalRank.totalStars})
                  </Text>
                </View>

                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '800',
                    color: m.isCurrentUser && !theme.isDark ? theme.primary : theme.textPrimary,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {pts} <Text style={{ fontSize: 10, fontWeight: '600', color: theme.textMuted }}>pts</Text>
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </LiquidGlassCard>

      <MosqueProofSection topThree={sorted.slice(0, 3)} period={period} />
    </Animated.ScrollView>
  );
});

const styles = StyleSheet.create({
  scrollContent: { padding: 16, paddingBottom: 112, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 20, fontWeight: '800', flexShrink: 1 },
  infoIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sub: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
  },
  podiumCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 4,
  },
  podiumCenter: {
    minHeight: 162,
    justifyContent: 'center',
  },
  podiumSide: {
    minHeight: 138,
    justifyContent: 'center',
  },
  podiumBadgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  podiumAvatarWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 3,
  },
  podiumName: { fontSize: 12, fontWeight: '800', textAlign: 'center' },
  podiumPts: { fontSize: 13.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  quoteStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
  },
  memberRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 13,
    borderWidth: 1,
    gap: 9,
  },
  compactRankNum: {
    width: 24,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  chatBtnText: { fontSize: 11.5, fontWeight: '700' },
  infoBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  leaderBannerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  flameWrap: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flameHalo: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emberDot: {
    position: 'absolute',
    top: 4,
    right: 9,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#F5C451',
  },
  leaderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  leaderTag: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  leaderNameText: {
    fontSize: 13.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  leaderQuoteText: {
    fontSize: 12.5,
    fontStyle: 'italic',
    fontWeight: '700',
    marginTop: 2,
    lineHeight: 17,
  },
  leaderPtsPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    shadowColor: GLASS_LEVELS.G1.shadowColor,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.07,
    shadowRadius: 18,
    elevation: 3,
  },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  listTitle: { fontSize: 16, fontWeight: '800' },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  memberName: { fontSize: 14, fontWeight: '700' },
  memberCardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 20,
    borderWidth: 1,
    gap: 10,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 2,
  },
});
