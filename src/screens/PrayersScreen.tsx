import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGrad, Path, RadialGradient as SvgRadial, Stop, Text as SvgText } from 'react-native-svg';
import { useNoorFlow } from '../context/NoorFlowContext';
import { useGlassScrollY } from '../context/GlassBlurContext';
import { SlideToConfirm } from '../components/SlideToConfirm';
import { getGlassSurfaceStyle, LiquidGlassCard } from '../components/LiquidGlassCard';
import { measureViewOrigin } from '../components/GenieWarpView';
import { GLASS_LEVELS } from '../theme/theme';
import { tr } from '../data/i18n';
import { lockTabSwipe, unlockTabSwipe } from '../utils/tabSwipeLock';
import { PrayerName } from '../types/noorflow';
import { countOnlineMembers } from '../utils/communityMembers';
import {
  addDays,
  formatHeaderDateLine,
  formatTime12h,
  getDailyChallenges,
  getFridayRecommendedSurah,
  getPrayerDisplayLabel,
  getPrayerSlot,
  hasPrayerTimePassed,
  isFriday,
  PRAYER_ORDER,
  scoreDailyLog,
  toDateKey,
} from '../utils/prayerTimes';

function getPrayerRowMeta(
  prayer: PrayerName,
  theme: { isDark: boolean; goldText: string; textPrimary: string; purple: string; primary: string }
): {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
} {
  switch (prayer) {
    case 'fajr':
      return { icon: 'partly-sunny-outline', color: theme.goldText };
    case 'dhuhr':
      return { icon: 'sunny-outline', color: theme.isDark ? theme.textPrimary : theme.primary };
    case 'asr':
      return { icon: 'sunny', color: theme.purple };
    case 'maghrib':
      return { icon: 'cloudy-night-outline', color: theme.goldText };
    case 'isha':
    default:
      return { icon: 'moon-outline', color: theme.isDark ? theme.textPrimary : theme.primary };
  }
}

export const PrayersScreen: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const scrollY = useGlassScrollY();
  const {
    theme,
    now,
    profile,
    stats,
    community,
    activeMasjid,
    selectedDateKey,
    setSelectedDateKey,
    updatePrayerStatus,
    setFridaySurahStatus,
    markAllPendingToday,
    todayPendingCount,
    openCheckIn,
    openModalWithGenie,
    openTimingsWithGenie,
  } = useNoorFlow();

  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [chartWidthPx, setChartWidthPx] = useState(320);
  const [dayStripWidth, setDayStripWidth] = useState(0);
  const [surahModalOpen, setSurahModalOpen] = useState(false);
  const dayStripRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const didInitDayScrollRef = useRef(false);
  const membersFlipAnim = useRef(new Animated.Value(0)).current;
  const membersOpenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rankingPillRef = useRef<ComponentRef<typeof View> | null>(null);
  const timingsPillRef = useRef<ComponentRef<typeof View> | null>(null);
  const ummahCardRef = useRef<ComponentRef<typeof View> | null>(null);
  const goalsCardRef = useRef<ComponentRef<typeof View> | null>(null);
  const tasbihPillRef = useRef<ComponentRef<typeof View> | null>(null);
  const lang = profile.language;

  useEffect(() => {
    return () => {
      if (membersOpenTimerRef.current) clearTimeout(membersOpenTimerRef.current);
    };
  }, []);

  const handleOpenMembersChat = () => {
    measureViewOrigin(ummahCardRef.current, (origin) => {
      openModalWithGenie('chat', origin);
    });
    membersFlipAnim.setValue(0);
    Animated.sequence([
      Animated.timing(membersFlipAnim, {
        toValue: 1,
        duration: 95,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(membersFlipAnim, {
        toValue: 0,
        duration: 120,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleOpenRankingGenie = () => {
    measureViewOrigin(rankingPillRef.current, (origin) => {
      openModalWithGenie('ranking', origin);
    });
  };

  const handleOpenTimingsGenie = () => {
    measureViewOrigin(timingsPillRef.current, (origin) => {
      openTimingsWithGenie(origin);
    });
  };

  const handleOpenGoalsGenie = () => {
    measureViewOrigin(goalsCardRef.current, (origin) => {
      openModalWithGenie('challenges', origin);
    });
  };

  const handleOpenTasbihGenie = () => {
    measureViewOrigin(tasbihPillRef.current, (origin) => {
      openModalWithGenie('tasbih', origin);
    });
  };

  const todayKey = toDateKey(now);
  const isTodayFriday = isFriday(now);
  const fridaySurah = useMemo(() => getFridayRecommendedSurah(now), [todayKey]);
  const dailyChallenges = useMemo(() => getDailyChallenges(now), [todayKey]);
  const todayLog = profile.logs?.[todayKey];
  const fridaySurahDone = Boolean(todayLog?.fridaySurahCompleted);
  const completedChallengeIds = todayLog?.completedChallenges || [];
  const weekDays = useMemo(() => {
    const list = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const d = addDays(now, offset);
      const key = toDateKey(d);
      const label =
        offset === 0
          ? 'Today'
          : d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2);
      list.push({ date: d, dateKey: key, label, dayNum: String(d.getDate()) });
    }
    return list;
  }, [todayKey]);

  const activeDayObj =
    weekDays.find((d) => d.dateKey === selectedDateKey) || weekDays[weekDays.length - 1];
  const dayLog = profile.logs?.[activeDayObj.dateKey];
  const dayScore = scoreDailyLog(dayLog);

  const pendingTodayPrayers = useMemo(() => {
    const tLog = profile.logs?.[todayKey];
    return PRAYER_ORDER.filter((p) => {
      const st = tLog?.prayers?.[p];
      if (st && st !== 'pending') return false;
      return hasPrayerTimePassed(activeMasjid, p, now);
    });
  }, [profile.logs, todayKey, activeMasjid, now]);

  const onlineCount = useMemo(
    () => countOnlineMembers(community, profile.id, now.getTime()),
    [community, profile.id, now]
  );

  // Full calendar month series for interactive Consistency Trend wave
  const monthLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const todayIdx = Math.max(0, now.getDate() - 1);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const monthSeries = useMemo(() => {
    const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();
    const arr = [];
    for (let day = 1; day <= totalDays; day += 1) {
      const d = new Date(currentYear, currentMonth, day);
      const key = toDateKey(d);
      const sc = scoreDailyLog(profile.logs?.[key]);
      arr.push({
        key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        prayersDone: sc.prayersDone,
        points: sc.points,
        pct: Math.round((sc.prayersDone / 5) * 100),
      });
    }
    return arr;
  }, [currentYear, currentMonth, profile.logs]);

  const svgW = 320;
  const svgH = 120;
  const padX = 14;
  const padTop = 14;
  const padBottom = 20;
  const cW = svgW - padX * 2;
  const cH = svgH - padTop - padBottom;

  const coords = useMemo(
    () =>
      monthSeries.map((pt, i) => ({
        ...pt,
        x: padX + (i / Math.max(1, monthSeries.length - 1)) * cW,
        y: padTop + cH - (pt.pct / 100) * cH,
      })),
    [monthSeries, cW, cH]
  );

  const { linePath, areaPath } = useMemo(() => {
    if (coords.length === 0) return { linePath: '', areaPath: '' };
    let d = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 0; i < coords.length - 1; i += 1) {
      const curr = coords[i];
      const next = coords[i + 1];
      const midX = (curr.x + next.x) / 2;
      d += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
    }
    const last = coords[coords.length - 1];
    const first = coords[0];
    const base = padTop + cH;
    return { linePath: d, areaPath: `${d} L ${last.x} ${base} L ${first.x} ${base} Z` };
  }, [coords, cH]);

  const chartWidthRef = useRef(320);
  const chartTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const updateScrubFromX = (locationX: number) => {
    const ratio = Math.max(0, Math.min(1, locationX / Math.max(1, chartWidthRef.current)));
    const idx = Math.round(ratio * (coords.length - 1));
    setScrubIndex(idx);
  };

  const chartPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 8 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4,
      onPanResponderTerminationRequest: (_, gs) => Math.abs(gs.dy) > Math.abs(gs.dx),
      onPanResponderGrant: (e) => {
        lockTabSwipe(900);
        updateScrubFromX(e.nativeEvent.locationX);
      },
      onPanResponderMove: (e) => updateScrubFromX(e.nativeEvent.locationX),
      onPanResponderRelease: () => unlockTabSwipe(),
      onPanResponderTerminate: () => unlockTabSwipe(),
    })
  ).current;

  const activePoint =
    scrubIndex !== null ? coords[scrubIndex] : coords[Math.min(todayIdx, coords.length - 1)];

  const prayerBreakdown = useMemo(() => {
    const monthPrefix = todayKey.slice(0, 7);
    const loggedKeys = Object.keys(profile.logs || {}).filter((k) => k.startsWith(monthPrefix));
    const denom = Math.max(1, loggedKeys.length);
    return PRAYER_ORDER.map((p) => {
      let done = 0;
      for (const k of loggedKeys) {
        const st = profile.logs[k]?.prayers?.[p];
        if (st === 'prayed' || st === 'qaza' || st === 'excused') done += 1;
      }
      const pct = loggedKeys.length === 0 ? 0 : Math.round((done / denom) * 100);
      return { prayer: p, label: getPrayerDisplayLabel(p, now).label.replace(' (Zohar)', ''), pct };
    });
  }, [profile.logs, todayKey]);

  return (
    <Animated.ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingBottom: Math.max(insets.bottom, 16) + 124 },
      ]}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={16}
      maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
      onScroll={
        scrollY
          ? Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
              useNativeDriver: true,
            })
          : undefined
      }
    >
      {/* Greeting Header & Quick Pills (Stitch Prayers Home) */}
      <View collapsable={false} style={styles.greetingRow}>
        <View style={{ width: '100%' }}>
          <Text style={[styles.greetingTitle, { color: theme.text }]} numberOfLines={2}>
            {tr(lang, 'greetingPrefix')}, {profile.name}
          </Text>
          <Text style={[styles.greetingSub, { color: theme.textSecondary, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
            {formatHeaderDateLine(now)} · {profile.cityName}
          </Text>
        </View>
        <View style={styles.topBtns}>
          <View ref={rankingPillRef} collapsable={false}>
            <TouchableOpacity
              style={[styles.rankPill, getGlassSurfaceStyle(theme, 'clear')]}
              onPress={handleOpenRankingGenie}
              delayPressIn={0}
              hitSlop={8}
              activeOpacity={0.72}
            >
              <Ionicons name="trophy-outline" size={16} color={theme.goldText} />
              <Text style={[styles.rankPillText, { color: theme.textPrimary }]}>
                {tr(lang, 'rankingSystem')}
              </Text>
            </TouchableOpacity>
          </View>
          <View ref={timingsPillRef} collapsable={false}>
            <TouchableOpacity
              style={[styles.rankPill, getGlassSurfaceStyle(theme, 'clear')]}
              delayPressIn={0}
              hitSlop={8}
              activeOpacity={0.72}
              onPress={handleOpenTimingsGenie}
            >
              <Ionicons name="time-outline" size={16} color={theme.isDark ? theme.textPrimary : theme.primary} />
              <Text style={[styles.timingsLink, { color: theme.textPrimary }]}>
                {tr(lang, 'timings')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Friday Jumu'ah Surah Card (only visible on Fridays) */}
      <View collapsable={false}>
        {isTodayFriday && (
          <LiquidGlassCard
            theme={theme}
            variant="warmPearl"
            radius={22}
            style={{ marginBottom: 12 }}
            contentStyle={{ padding: 16 }}
          >
            <View style={styles.fridayTopRow}>
              <View style={styles.checkInEyebrowRow}>
                <Ionicons name="book-outline" size={14} color={theme.emeraldText} />
                <Text style={[styles.checkInEyebrow, { color: theme.emeraldText }]}>
                  JUMU&apos;AH · READ THIS SURAH
                </Text>
              </View>
              <View
                style={[
                  styles.fridayPtsBadge,
                  getGlassSurfaceStyle(theme, fridaySurahDone ? 'emeraldTint' : 'champagneTint'),
                ]}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: fridaySurahDone ? theme.emeraldText : theme.goldText,
                  }}
                >
                  {fridaySurahDone ? '✓ +10 pts Earned' : '+10 pts'}
                </Text>
              </View>
            </View>

            <View style={styles.fridaySurahRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.fridaySurahName, { color: theme.text }]}>
                  {fridaySurah.englishName}
                </Text>
                <Text style={[styles.fridaySurahMeta, { color: theme.textSecondary }]}>
                  Surah {fridaySurah.number} · {fridaySurah.ayahs} Ayahs · {fridaySurah.virtue}
                </Text>
              </View>
              <Text style={[styles.fridaySurahArabic, { color: theme.emeraldText }]}>
                {fridaySurah.arabicName}
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.fridayActionBtn,
                fridaySurahDone
                  ? getGlassSurfaceStyle(theme, 'emeraldTint')
                  : { backgroundColor: theme.emerald, borderColor: 'rgba(255,255,255,0.28)' },
              ]}
              onPress={() => setSurahModalOpen(true)}
              activeOpacity={0.85}
            >
              <Ionicons
                name={fridaySurahDone ? 'checkmark-circle' : 'checkmark-circle-outline'}
                size={16}
                color={fridaySurahDone ? theme.emeraldText : theme.primaryText}
              />
              <Text
                style={[
                  styles.fridayActionText,
                  { color: fridaySurahDone ? theme.emeraldText : theme.primaryText },
                ]}
              >
                {fridaySurahDone ? 'Completed (+10 pts) · Tap to Undo' : 'Complete (+10 pts)'}
              </Text>
            </TouchableOpacity>
          </LiquidGlassCard>
        )}
      </View>

      {/* Check-In Due Card */}
      <View collapsable={false}>
        {pendingTodayPrayers.length > 0 && (
          <LiquidGlassCard theme={theme} variant="warmPearl" radius={20} style={{ marginBottom: 14 }} contentStyle={{ padding: 18 }}>
            <View style={styles.checkInHeader}>
              <View style={{ flex: 1 }}>
                <View style={styles.checkInEyebrowRow}>
                  <Ionicons name="time-outline" size={14} color={theme.goldText} />
                  <Text style={[styles.checkInEyebrow, { color: theme.goldText }]}>
                    {tr(lang, 'checkInDue').toUpperCase()} · {todayPendingCount} PENDING
                  </Text>
                </View>
                <Text style={[styles.checkInTitle, { color: theme.text }]} numberOfLines={2}>
                  Did you pray{' '}
                  {pendingTodayPrayers
                    .map((p) => getPrayerDisplayLabel(p, now).label.replace(' (Zohar)', ''))
                    .join(', ')}{' '}
                  today?
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.allBtn,
                  theme.isDark
                    ? { backgroundColor: theme.inkPrimary }
                    : {
                        backgroundColor: 'rgba(255, 236, 239, 0.88)',
                        borderWidth: 1,
                        borderColor: 'rgba(184, 59, 102, 0.22)',
                      },
                ]}
                delayPressIn={0}
                activeOpacity={0.82}
                onPress={markAllPendingToday}
              >
                <Ionicons name="checkmark" size={14} color={theme.isDark ? '#1E293B' : theme.primary} />
                <Text style={[styles.allBtnText, { color: theme.isDark ? '#1E293B' : theme.primary }]}>
                  All (+{todayPendingCount * 10})
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8, marginTop: 12 }}>
              {pendingTodayPrayers.map((p) => {
                const slot = getPrayerSlot(activeMasjid, p, now);
                const disp = getPrayerDisplayLabel(p, now);
                const pMeta = getPrayerRowMeta(p, theme);
                return (
                  <View
                    key={p}
                    style={[styles.dueRow, getGlassSurfaceStyle(theme, 'clear')]}
                  >
                    <View style={[styles.prayerIconTile, getGlassSurfaceStyle(theme, 'neuTile')]}>
                      <Ionicons name={pMeta.icon} size={17} color={pMeta.color} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.dueName, { color: theme.text }]} numberOfLines={1}>
                        {disp.label.replace(' (Zohar)', '')}
                      </Text>
                      <Text style={[styles.dueTime, { color: theme.textSecondary, fontVariant: ['tabular-nums'] }]}>
                        {formatTime12h(slot.azaan)}
                      </Text>
                    </View>
                    <View style={styles.actionGroup}>
                      <TouchableOpacity
                        style={[styles.miniBtn, getGlassSurfaceStyle(theme, 'neuControl')]}
                        onPress={() => openCheckIn(todayKey, p)}
                        delayPressIn={0}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.miniBtnText, { color: theme.isDark ? theme.inkPrimary : theme.primary }]}>
                          {tr(lang, 'prayed')}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.miniBtn, getGlassSurfaceStyle(theme, 'neuControl')]}
                        onPress={() => updatePrayerStatus(todayKey, p, 'missed')}
                        delayPressIn={0}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.miniBtnText, { color: theme.textSecondary }]}>
                          {tr(lang, 'missed')}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.shieldBtnRound, getGlassSurfaceStyle(theme, 'neuControl')]}
                        onPress={() => updatePrayerStatus(todayKey, p, 'excused')}
                        delayPressIn={0}
                        activeOpacity={0.75}
                        accessibilityLabel={tr(lang, 'excused')}
                      >
                        <Ionicons name="shield-outline" size={14} color={theme.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          </LiquidGlassCard>
        )}
      </View>

      {/* Hero Card: Today Progress Ring (X/5) + 5 Prayer Dots + Points & Streak + Tasbih */}
      <LiquidGlassCard
        theme={theme}
        level="G2"
        variant="warmPearl"
        radius={20}
        style={{ marginBottom: 14 }}
        contentStyle={styles.heroWrapInner}
      >
        {(() => {
          const doneCount = stats.todayPrayersDone;
          const r = 40;
          const circ = 2 * Math.PI * r;
          const dashOffset = circ * (1 - Math.max(0, Math.min(1, doneCount / 5)));
          const todayLogObj = profile.logs?.[todayKey];
          return (
            <>
              <View style={styles.heroRow}>
                <View style={styles.heroRingWrap}>
                  <Svg width={96} height={96} viewBox="0 0 96 96">
                    <Circle
                      cx="48"
                      cy="48"
                      r={r}
                      stroke={theme.isDark ? 'rgba(255, 255, 255, 0.14)' : theme.mutedChampagne}
                      strokeWidth={8}
                      fill="none"
                    />
                    <Circle
                      cx="48"
                      cy="48"
                      r={r}
                      stroke={theme.isDark ? theme.inkPrimary : theme.primary}
                      strokeWidth={8}
                      strokeLinecap="round"
                      strokeDasharray={`${circ} ${circ}`}
                      strokeDashoffset={dashOffset}
                      transform="rotate(-90 48 48)"
                      fill="none"
                    />
                  </Svg>
                  <View style={styles.heroRingCenter} pointerEvents="none">
                    <Text style={[styles.heroRingVal, { color: theme.textPrimary }]}>
                      {doneCount}/5
                    </Text>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: theme.isDark ? theme.textSecondary : theme.goldText, letterSpacing: 0.4 }}>
                      TODAY
                    </Text>
                  </View>
                </View>

                <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
                  <View style={styles.dotsStrip}>
                    {PRAYER_ORDER.map((p: PrayerName) => {
                      const st = todayLogObj?.prayers?.[p] ?? 'pending';
                      const isDoneDot = st === 'prayed' || st === 'qaza';
                      const dotColor = isDoneDot
                        ? theme.isDark
                          ? theme.inkPrimary
                          : theme.primary
                        : st === 'missed'
                          ? theme.danger
                          : st === 'excused'
                            ? theme.warmTangerine
                            : theme.isDark
                              ? 'rgba(255,255,255,0.18)'
                              : 'rgba(255, 255, 255, 0.85)';
                      const letter = getPrayerDisplayLabel(p, now).label.slice(0, 1);
                      return (
                        <View key={p} style={styles.prayerDotCol}>
                          <View
                            style={[
                              styles.prayerDotCircle,
                              {
                                backgroundColor: dotColor,
                                borderWidth: st === 'pending' ? 2 : 0,
                                borderColor: st === 'pending' ? theme.outlineVariant : 'transparent',
                              },
                            ]}
                          />
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: '600',
                              color: isDoneDot ? (theme.isDark ? theme.inkPrimary : theme.primary) : theme.textSecondary,
                            }}
                          >
                            {letter}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  <View style={styles.heroChipsRow}>
                    <View style={[styles.heroMiniChip, getGlassSurfaceStyle(theme, 'neuControl')]}>
                      <Ionicons name="sparkles-outline" size={14} color={theme.isDark ? theme.inkPrimary : theme.primary} />
                      <Text style={[styles.heroMiniChipText, { color: theme.textPrimary }]}>
                        {stats.todayPoints} pts{fridaySurahDone ? ' · Surah' : ''}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.heroMiniChip,
                        {
                          backgroundColor: theme.isDark ? theme.secondary95 : '#FFD9E3',
                          borderColor: theme.isDark ? 'rgba(241, 154, 89, 0.35)' : 'rgba(255, 255, 255, 0.90)',
                        },
                      ]}
                    >
                      <Ionicons name="flame-outline" size={14} color={theme.isDark ? theme.goldText : '#3A061E'} />
                      <Text style={[styles.heroMiniChipText, { color: theme.isDark ? theme.goldText : '#3A061E' }]}>
                        {stats.currentStreak}d streak · Best {stats.bestStreak}d
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <View ref={tasbihPillRef} collapsable={false}>
                <TouchableOpacity
                  onPress={handleOpenTasbihGenie}
                  activeOpacity={0.78}
                  style={[styles.heroTasbihPill, getGlassSurfaceStyle(theme, 'clear')]}
                >
                  <View style={[styles.prayerIconTile, getGlassSurfaceStyle(theme, 'neuTile')]}>
                    <Ionicons name="radio-button-on-outline" size={17} color={theme.isDark ? theme.inkPrimary : theme.primary} />
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: theme.textPrimary, flex: 1, fontVariant: ['tabular-nums'] }}>
                    Tasbih · {stats.tasbihPoints} pts
                  </Text>
                  <View style={[styles.tasbihTapBtn, getGlassSurfaceStyle(theme, 'neuControl')]}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.isDark ? theme.inkPrimary : theme.primary }}>Tap</Text>
                    <Ionicons name="arrow-forward" size={14} color={theme.isDark ? theme.inkPrimary : theme.primary} />
                  </View>
                </TouchableOpacity>
              </View>
            </>
          );
        })()}
      </LiquidGlassCard>

      {/* 3-Column Overview Strip: Month, Ummah, Goals */}
      <View collapsable={false} style={styles.compactRow}>
        <LiquidGlassCard theme={theme} level="G1" variant="warmPearl" radius={20} style={{ flex: 1 }} contentStyle={styles.compactCardInner}>
          <View style={styles.statTopStrip}>
            <View style={[styles.compactTileIcon, getGlassSurfaceStyle(theme, 'neuTile')]}>
              <Ionicons name="calendar-outline" size={15} color={theme.isDark ? theme.inkPrimary : theme.primary} />
            </View>
            <Text style={[styles.compactOverline, { color: theme.textSecondary }]} numberOfLines={1}>
              {tr(lang, 'month').toUpperCase()}
            </Text>
          </View>
          <View>
            <Text style={[styles.compactValue, { color: theme.text }]}>{stats.monthlyPoints}</Text>
            <Text style={[styles.compactSub, { color: theme.textSecondary }]} numberOfLines={1}>
              All {stats.allTimePoints}
            </Text>
          </View>
        </LiquidGlassCard>

        <View ref={ummahCardRef} collapsable={false} style={{ flex: 1 }}>
          <Animated.View
            style={{
              flex: 1,
              transform: [
                {
                  scale: membersFlipAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0.97],
                  }),
                },
              ],
            }}
          >
            <LiquidGlassCard
              theme={theme}
              level="G1"
              variant="warmPearl"
              radius={20}
              onPress={handleOpenMembersChat}
              contentStyle={styles.compactCardInner}
            >
              <View style={styles.statTopStrip}>
                <View style={[styles.compactTileIcon, getGlassSurfaceStyle(theme, 'neuTile')]}>
                  <Ionicons name="people-outline" size={15} color={theme.success} />
                </View>
                <Text style={[styles.compactOverline, { color: theme.textSecondary }]} numberOfLines={1}>
                  UMMAH
                </Text>
              </View>
              <View>
                <Text style={[styles.compactValue, { color: theme.text }]}>{community.length}</Text>
                <Text style={[styles.compactSub, { color: theme.success }]} numberOfLines={1}>
                  {onlineCount} online
                </Text>
              </View>
            </LiquidGlassCard>
          </Animated.View>
        </View>

        <View ref={goalsCardRef} collapsable={false} style={{ flex: 1 }}>
          <LiquidGlassCard
            theme={theme}
            level="G1"
            variant="warmPearl"
            radius={20}
            style={{ flex: 1 }}
            onPress={handleOpenGoalsGenie}
            contentStyle={styles.compactCardInner}
          >
          <View style={styles.statTopStrip}>
            <View style={[styles.compactTileIcon, getGlassSurfaceStyle(theme, 'neuTile')]}>
              <Ionicons name="trophy-outline" size={15} color={theme.goldText} />
            </View>
            <Text style={[styles.compactOverline, { color: theme.textSecondary }]} numberOfLines={1}>
              GOALS
            </Text>
          </View>
          <View>
            <Text style={[styles.compactValue, { color: theme.text }]}>
              {completedChallengeIds.length}/{dailyChallenges.length}
            </Text>
            <Text style={[styles.compactSub, { color: theme.textSecondary }]} numberOfLines={1}>
              Daily
            </Text>
          </View>
        </LiquidGlassCard>
        </View>
      </View>

      {/* Daily 5 Namaz Section */}
      <LiquidGlassCard theme={theme} level="G1" variant="warmPearl" radius={20} style={{ marginBottom: 14 }} contentStyle={{ padding: 18 }}>
        <View style={styles.dailyHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {tr(lang, 'dailyNamaz')}
            </Text>
            <Text style={[styles.cardSub, { color: theme.textSecondary }]}>
              {activeDayObj.label} · Tap to mark
            </Text>
          </View>
          <View style={[styles.ptsBadgePill, getGlassSurfaceStyle(theme, 'neuControl')]}>
            <Text style={[styles.ptsBadge, { color: theme.isDark ? theme.inkPrimary : theme.primary }]}>
              {dayScore.prayersDone}/5 · {dayScore.points} pts
            </Text>
          </View>
        </View>

        <View
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 120 && Math.abs(w - dayStripWidth) > 0.5) {
              setDayStripWidth(w);
            }
          }}
        >
          {(() => {
            const dayGap = 8;
            const pillW =
              dayStripWidth > 120
                ? Math.max(48, Math.floor((dayStripWidth - dayGap * 4) / 5))
                : 56;
            const snapStep = pillW + dayGap;
            return (
              <ScrollView
                ref={dayStripRef}
                horizontal
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                snapToInterval={snapStep}
                snapToAlignment="start"
                decelerationRate="fast"
                contentContainerStyle={[styles.dayStrip, { gap: dayGap, paddingTop: 14, paddingBottom: 14 }]}
                onContentSizeChange={() => {
                  if (!didInitDayScrollRef.current && dayStripWidth > 120) {
                    didInitDayScrollRef.current = true;
                    dayStripRef.current?.scrollToEnd({ animated: false });
                  }
                }}
                onTouchStart={() => lockTabSwipe(800)}
                onTouchEnd={() => unlockTabSwipe()}
                onTouchCancel={() => unlockTabSwipe()}
                onScrollBeginDrag={() => lockTabSwipe(800)}
                onScrollEndDrag={() => unlockTabSwipe()}
              >
                {weekDays.map((d) => {
                  const active = d.dateKey === activeDayObj.dateKey;
                  const sc = scoreDailyLog(profile.logs?.[d.dateKey]);
                  return (
                    <TouchableOpacity
                      key={d.dateKey}
                      delayPressIn={0}
                      activeOpacity={0.78}
                      style={[
                        styles.dayPill,
                        { width: pillW },
                        active
                          ? {
                              backgroundColor: theme.isDark ? theme.warmTangerine : theme.primary,
                              borderColor: 'rgba(255, 255, 255, 0.72)',
                              shadowColor: theme.isDark ? '#92440A' : '#7E0E3E',
                              shadowOffset: { width: 0, height: 4 },
                              shadowOpacity: 0.16,
                              shadowRadius: 10,
                            }
                          : getGlassSurfaceStyle(theme, 'clear'),
                      ]}
                      onPress={() => setSelectedDateKey(d.dateKey)}
                    >
                      <Text style={[styles.dayLbl, { color: active ? (theme.isDark ? '#273246' : '#FFFFFF') : theme.textSecondary, fontWeight: active ? '700' : '500' }]}>
                        {d.label}
                      </Text>
                      <Text style={[styles.dayNum, { color: active ? (theme.isDark ? '#273246' : '#FFFFFF') : theme.text }]}>{d.dayNum}</Text>
                      <Text style={[styles.dayDone, { color: active ? (theme.isDark ? '#273246' : '#FFFFFF') : theme.textSecondary }]}>
                        {sc.prayersDone}/5
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            );
          })()}
        </View>

        <View style={{ gap: 8 }}>
          {PRAYER_ORDER.map((p: PrayerName) => {
            const st = dayLog?.prayers?.[p] ?? 'pending';
            const slot = getPrayerSlot(activeMasjid, p, activeDayObj.date);
            const disp = getPrayerDisplayLabel(p, activeDayObj.date);
            const pMeta = getPrayerRowMeta(p, theme);
            const isTodaySelected = activeDayObj.dateKey === todayKey;
            const passed = !isTodaySelected || hasPrayerTimePassed(activeMasjid, p, now);
            const isPrayed = st === 'prayed' || st === 'qaza';
            const isMissed = st === 'missed';
            const isExcused = st === 'excused';
            const isUpcoming = st === 'pending' && !passed;

            const statusLabel =
              st === 'prayed'
                ? 'Prayed'
                : st === 'qaza'
                  ? 'Qaza'
                  : st === 'missed'
                    ? 'Missed'
                    : st === 'excused'
                      ? 'Excused'
                      : isUpcoming
                        ? `Jamaat ${formatTime12h(slot.jamaat)}`
                        : 'Due';

            const rowSurface = isPrayed
              ? theme.isDark
                ? getGlassSurfaceStyle(theme, 'successTint')
                : {
                    backgroundColor: 'rgba(255, 236, 239, 0.78)',
                    borderColor: 'rgba(184, 59, 102, 0.22)',
                  }
              : isMissed
                ? { backgroundColor: theme.dangerTint, borderColor: theme.dangerBorder }
                : getGlassSurfaceStyle(theme, 'clear');

            const titleColor = isPrayed
              ? theme.isDark
                ? theme.onSuccessContainer
                : theme.text
              : isMissed
                ? theme.isDark
                  ? theme.danger
                  : '#93000A'
                : theme.text;
            const subColor = isPrayed
              ? theme.isDark
                ? theme.onSuccessContainer
                : theme.primary
              : isMissed
                ? theme.isDark
                  ? theme.danger
                  : '#93000A'
                : theme.textSecondary;

            return (
              <View key={p} style={[styles.prayerRow, rowSurface]}>
                <TouchableOpacity
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }}
                  disabled={isUpcoming}
                  delayPressIn={0}
                  activeOpacity={0.72}
                  onPress={() => openCheckIn(activeDayObj.dateKey, p)}
                >
                  <View style={[styles.prayerIconTile, getGlassSurfaceStyle(theme, 'neuTile')]}>
                    <Ionicons
                      name={pMeta.icon}
                      size={17}
                      color={isPrayed ? (theme.isDark ? theme.success : theme.primary) : isMissed ? theme.danger : pMeta.color}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.prayerName, { color: titleColor }]} numberOfLines={1}>
                      {disp.label.replace(' (Zohar)', '')}{' '}
                      <Text style={{ fontWeight: '500', color: subColor }}>{disp.arabic}</Text>
                    </Text>
                    <Text style={[styles.prayerStatus, { color: subColor, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
                      {formatTime12h(slot.azaan)} · {statusLabel}
                    </Text>
                  </View>
                </TouchableOpacity>

                {isUpcoming ? (
                  <View style={[styles.prayedDonePill, getGlassSurfaceStyle(theme, 'neuControl')]}>
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textSecondary }}>
                      {formatTime12h(slot.jamaat)}
                    </Text>
                  </View>
                ) : isPrayed ? (
                  <TouchableOpacity
                    onPress={() => openCheckIn(activeDayObj.dateKey, p)}
                    delayPressIn={0}
                    activeOpacity={0.78}
                    style={[
                      styles.prayedDonePill,
                      {
                        backgroundColor: theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255, 255, 255, 0.88)',
                        borderColor: theme.isDark ? 'rgba(255,255,255,0.22)' : '#FFFFFF',
                      },
                    ]}
                  >
                    <Ionicons name="checkmark" size={14} color={theme.isDark ? theme.onSuccessContainer : theme.primary} />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.isDark ? theme.onSuccessContainer : theme.primary }}>
                      {st === 'qaza' ? 'Qaza' : tr(lang, 'prayed')}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.rowBtns}>
                    <TouchableOpacity
                      style={[styles.rowBtn, getGlassSurfaceStyle(theme, 'neuControl')]}
                      onPress={() => openCheckIn(activeDayObj.dateKey, p)}
                      delayPressIn={0}
                      activeOpacity={0.78}
                    >
                      <Text style={[styles.rowBtnText, { color: theme.textPrimary }]}>
                        {tr(lang, 'prayed')}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.rowBtn,
                        isMissed
                          ? { backgroundColor: theme.danger, borderColor: theme.danger }
                          : getGlassSurfaceStyle(theme, 'neuControl'),
                      ]}
                      delayPressIn={0}
                      activeOpacity={0.75}
                      onPress={() =>
                        updatePrayerStatus(activeDayObj.dateKey, p, isMissed ? 'pending' : 'missed')
                      }
                    >
                      <Text
                        style={[
                          styles.rowBtnText,
                          { color: isMissed ? '#FFFFFF' : theme.textSecondary },
                        ]}
                      >
                        {tr(lang, 'missed')}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.shieldBtnRound,
                        isExcused
                          ? { backgroundColor: theme.secondary95, borderColor: theme.warmTangerine }
                          : getGlassSurfaceStyle(theme, 'neuControl'),
                      ]}
                      delayPressIn={0}
                      activeOpacity={0.75}
                      onPress={() =>
                        updatePrayerStatus(activeDayObj.dateKey, p, isExcused ? 'pending' : 'excused')
                      }
                    >
                      <Ionicons
                        name="shield-outline"
                        size={14}
                        color={isExcused ? theme.goldText : theme.textSecondary}
                      />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </LiquidGlassCard>

      {/* Combined Consistency Trend & Prayer Analysis Card */}
      <LiquidGlassCard theme={theme} variant="warmPearl" radius={20} style={{ marginBottom: 14 }} contentStyle={{ padding: 18 }}>
        <View style={styles.dailyHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {monthLabel} Trend
            </Text>
            <Text style={[styles.cardSub, { color: theme.textSecondary }]}>
              Daily completion rate
            </Text>
          </View>
          {activePoint && (
            <View style={[styles.trendBadge, getGlassSurfaceStyle(theme, 'clear'), { borderWidth: 1 }]}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textPrimary, fontVariant: ['tabular-nums'] }}>
                {activePoint.label} · {activePoint.prayersDone}/5
              </Text>
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.isDark ? theme.inkPrimary : theme.primary, fontVariant: ['tabular-nums'] }}>
                {activePoint.pct}% · {activePoint.points} pts
              </Text>
            </View>
          )}
        </View>

        <View
          style={{ marginTop: 10 }}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 40) {
              chartWidthRef.current = w;
              setChartWidthPx(w);
            }
          }}
          onTouchStart={(e) => {
            lockTabSwipe(800);
            chartTouchStartRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
          }}
          onTouchEnd={(e) => {
            unlockTabSwipe();
            const start = chartTouchStartRef.current;
            chartTouchStartRef.current = null;
            if (!start) return;
            const dx = Math.abs(e.nativeEvent.pageX - start.x);
            const dy = Math.abs(e.nativeEvent.pageY - start.y);
            if (dx < 6 && dy < 6) {
              updateScrubFromX(e.nativeEvent.locationX);
            }
          }}
          {...chartPan.panHandlers}
        >
          <View pointerEvents="none">
            <Svg height={svgH} width="100%" viewBox={`0 0 ${svgW} ${svgH}`}>
              <Defs>
                <SvgGrad id="noorArea" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={theme.isDark ? theme.inkPrimary : theme.primary} stopOpacity="0.16" />
                  <Stop offset="75%" stopColor={theme.isDark ? theme.inkPrimary : theme.primary} stopOpacity="0.03" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </SvgGrad>
              </Defs>
              {[0, 50, 100].map((pct) => {
                const y = padTop + cH - (pct / 100) * cH;
                return (
                  <Line
                    key={pct}
                    x1={padX}
                    x2={svgW - padX}
                    y1={y}
                    y2={y}
                    stroke={theme.isDark ? theme.outlineVariant : '#EAD5D8'}
                    strokeOpacity={pct === 0 ? 1 : 0.75}
                    strokeDasharray={pct === 0 ? undefined : '4 4'}
                  />
                );
              })}
              <Path d={areaPath} fill="url(#noorArea)" />
              <Path d={linePath} stroke={theme.isDark ? theme.inkPrimary : theme.primary} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />

              {activePoint && (
                <>
                  <Line
                    x1={activePoint.x}
                    x2={activePoint.x}
                    y1={padTop - 6}
                    y2={padTop + cH}
                    stroke={theme.isDark ? theme.textMuted : theme.goldText}
                    strokeWidth={1.2}
                    strokeDasharray="3 3"
                  />
                  <Circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r={scrubIndex !== null ? 6 : 5}
                    fill="#FFFFFF"
                    stroke={theme.isDark ? theme.warmTangerine : theme.purple}
                    strokeWidth={2.5}
                  />
                </>
              )}

              {[0, Math.floor((coords.length - 1) / 2), coords.length - 1].map((idx) => {
                const pt = coords[idx];
                if (!pt) return null;
                return (
                  <SvgText
                    key={pt.key}
                    x={pt.x}
                    y={svgH - 4}
                    fontSize="11"
                    fontWeight="600"
                    fill={theme.textSecondary}
                    textAnchor={idx === 0 ? 'start' : idx === coords.length - 1 ? 'end' : 'middle'}
                  >
                    {pt.label}
                  </SvgText>
                );
              })}
            </Svg>
          </View>
        </View>

        <View
          style={{
            marginTop: 14,
            paddingTop: 14,
            borderTopWidth: 1,
            borderTopColor: theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(221, 191, 197, 0.45)',
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }}>{tr(lang, 'prayerAnalysis')}</Text>
            <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textSecondary }}>Monthly rate</Text>
          </View>
          <View style={{ gap: 10 }}>
            {prayerBreakdown.map((item) => (
              <View key={item.prayer}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '600', color: theme.text }}>{item.label}</Text>
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '600',
                      fontVariant: ['tabular-nums'],
                      color: item.pct > 0 ? (theme.isDark ? theme.inkPrimary : theme.primary) : theme.textSecondary,
                    }}
                  >
                    {item.pct}%
                  </Text>
                </View>
                <View
                  style={[
                    styles.barTrack,
                    { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : theme.surfaceContainerLow },
                  ]}
                >
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: item.pct > 0 ? `${item.pct}%` : 0,
                        backgroundColor: theme.isDark ? theme.inkPrimary : theme.primary,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>
      </LiquidGlassCard>

      {/* Friday Surah Slide-to-Confirm Modal */}
      <Modal
        visible={surahModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSurahModalOpen(false)}
      >
        <View style={[styles.surahModalBackdrop, { backgroundColor: theme.sheetScrim }]}>
          <LiquidGlassCard theme={theme} variant="floating" radius={24} style={{ width: '100%', maxWidth: 380 }} contentStyle={{ padding: 18 }}>
            <View style={styles.surahModalHeader}>
              <Text style={[styles.checkInEyebrow, { color: theme.primary }]}>
                JUMU&apos;AH SURAH CHECK-IN
              </Text>
              <TouchableOpacity onPress={() => setSurahModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.surahModalTitle, { color: theme.text }]}>
              Read this Surah · {fridaySurah.englishName}
            </Text>
            <Text style={[styles.surahModalArabic, { color: theme.primaryDark }]}>
              {fridaySurah.arabicName}
            </Text>
            <Text style={[styles.surahModalSub, { color: theme.textMuted }]}>
              Surah {fridaySurah.number} ({fridaySurah.ayahs} Ayahs) · {todayKey}
            </Text>

            <View style={{ marginTop: 14, gap: 10 }}>
              {!fridaySurahDone ? (
                <SlideToConfirm
                  label="Slide Complete (+10 pts)"
                  bgColor={theme.amberLight}
                  borderColor={theme.amberBorder}
                  knobColor={theme.primary}
                  knobIconColor={theme.primaryText}
                  textColor={theme.primaryDark}
                  soundVariant="jamaat"
                  soundEnabled
                  onConfirm={() => {
                    setFridaySurahStatus(todayKey, true, fridaySurah.englishName).catch(() => {});
                    setSurahModalOpen(false);
                  }}
                />
              ) : (
                <SlideToConfirm
                  label="Slide · Unmark / Reset (-10 pts)"
                  bgColor={theme.isDark ? '#361316' : 'rgba(254, 236, 236, 0.85)'}
                  borderColor={theme.isDark ? '#6E2228' : '#F8C1C4'}
                  knobColor="#EF4444"
                  textColor={theme.isDark ? '#FCA5A5' : '#991B1B'}
                  soundVariant="unmark"
                  soundEnabled
                  onConfirm={() => {
                    setFridaySurahStatus(todayKey, false, fridaySurah.englishName).catch(() => {});
                    setSurahModalOpen(false);
                  }}
                />
              )}
            </View>

            <Text style={[styles.surahModalHint, { color: theme.textMuted }]}>
              {fridaySurahDone
                ? 'Slide all the way right to unmark and remove +10 pts'
                : 'Slide all the way right after reading to claim +10 pts'}
            </Text>

            <TouchableOpacity
              style={[
                styles.surahCancelBtn,
                getGlassSurfaceStyle(theme, 'clear'),
              ]}
              onPress={() => setSurahModalOpen(false)}
              activeOpacity={0.8}
            >
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.textSecondary }}>
                {tr(lang, 'cancel')}
              </Text>
            </TouchableOpacity>
          </LiquidGlassCard>
        </View>
      </Modal>
    </Animated.ScrollView>
  );
});

const styles = StyleSheet.create({
  scrollContent: { padding: 16, paddingBottom: 112 },
  greetingRow: { flexDirection: 'column', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  greetingTitle: { fontSize: 25, fontWeight: '700', letterSpacing: -0.3, lineHeight: 31 },
  greetingSub: { fontSize: 12, fontWeight: '400', marginTop: 4 },
  topBtns: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rankPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    gap: 7,
  },
  rankPillText: { fontSize: 12.5, fontWeight: '600' },
  timingsLink: { fontSize: 12.5, fontWeight: '600' },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    marginBottom: 14,
    shadowColor: GLASS_LEVELS.G1.shadowColor,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.09,
    shadowRadius: 22,
    elevation: 0,
  },
  prayerIconTile: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkInHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  checkInEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 3 },
  checkInEyebrow: { fontSize: 11.5, fontWeight: '600', letterSpacing: 0.5 },
  checkInTitle: { fontSize: 15.5, fontWeight: '600', lineHeight: 21 },
  allBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  allBtnText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  dueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    gap: 9,
  },
  dueName: { fontSize: 14, fontWeight: '600' },
  dueTime: { fontSize: 12, fontWeight: '500', marginTop: 1 },
  actionGroup: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 },
  miniBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  miniBtnText: { fontSize: 12, fontWeight: '600' },
  shieldBtnRound: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroWrapInner: { padding: 18, gap: 14 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  heroRingWrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  heroRingGlow: { position: 'absolute' },
  heroRingCenter: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  heroRingVal: { fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dotsStrip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  prayerDotCol: { alignItems: 'center', gap: 4, flex: 1 },
  prayerDotCircle: { width: 12, height: 12, borderRadius: 6 },
  heroChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  heroMiniChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  heroMiniChipText: { fontSize: 11.5, fontWeight: '600', fontVariant: ['tabular-nums'] },
  heroTasbihPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  tasbihTapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  compactRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  compactCardInner: { padding: 13, minHeight: 110, justifyContent: 'space-between', gap: 8 },
  statTopStrip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  compactTileIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactOverline: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0.5 },
  compactValue: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  compactSub: { fontSize: 11.5, fontWeight: '500', marginTop: 1, fontVariant: ['tabular-nums'] },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dailyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 19, fontWeight: '700', letterSpacing: -0.2 },
  cardSub: { fontSize: 12, fontWeight: '400', marginTop: 2 },
  ptsBadgePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  ptsBadge: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  dayStrip: { gap: 8 },
  dayPill: { width: 54, paddingVertical: 10, borderRadius: 16, borderWidth: 1, alignItems: 'center' },
  dayLbl: { fontSize: 11.5, fontWeight: '500' },
  dayNum: { fontSize: 16, fontWeight: '700', marginVertical: 2, fontVariant: ['tabular-nums'] },
  dayDone: { fontSize: 11.5, fontWeight: '500', fontVariant: ['tabular-nums'] },
  prayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
    minHeight: 62,
  },
  prayedDonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  prayerCardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 20,
    borderWidth: 1,
    gap: 10,
    elevation: 0,
  },
  chipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipPillTxt: { fontSize: 11.5, fontWeight: '700' },
  miniSquareBtn: {
    width: 28,
    height: 24,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prayerName: { fontSize: 14, fontWeight: '600' },
  prayerStatus: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
  jamaatOnly: { fontSize: 12, fontWeight: '600' },
  rowBtns: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  rowBtnText: { fontSize: 12, fontWeight: '600' },
  shieldBtn: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  trendBadge: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 14, alignItems: 'flex-end' },
  barTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  fridayTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  fridayPtsBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  fridaySurahRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  fridaySurahName: { fontSize: 16.5, fontWeight: '800' },
  fridaySurahMeta: { fontSize: 12, fontWeight: '700', marginTop: 3, lineHeight: 16 },
  fridaySurahArabic: { fontSize: 17, fontWeight: '700' },
  fridayActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  fridayActionText: { fontSize: 13.5, fontWeight: '800' },
  surahModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(232, 230, 242, 0.74)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  surahModalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
  },
  surahModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  surahModalTitle: { fontSize: 18, fontWeight: '800', marginTop: 8 },
  surahModalArabic: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  surahModalSub: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  surahModalHint: { fontSize: 11.5, fontWeight: '700', textAlign: 'center', marginTop: 10 },
  surahCancelBtn: {
    marginTop: 12,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
});
