import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { SlideToConfirm } from './SlideToConfirm';
import { AmbientAuraBackdrop } from './AmbientAuraBackdrop';
import { GenieWarpContainer, useGenieModalWarp } from './GenieWarpView';
import { tr } from '../data/i18n';
import { DailyChallengeItem, getDailyChallenges, isFriday, toDateKey } from '../utils/prayerTimes';

function getChallengeIconName(icon: DailyChallengeItem['icon']): keyof typeof Ionicons.glyphMap {
  switch (icon) {
    case 'azaan':
      return 'megaphone-outline';
    case 'invite':
      return 'people-outline';
    case 'sun':
      return 'sunny-outline';
    case 'charity':
      return 'heart-outline';
    case 'parents':
      return 'home-heart' as keyof typeof Ionicons.glyphMap;
    case 'quran':
      return 'book-outline';
    case 'jummah':
      return 'star-outline';
    case 'masjid':
      return 'business-outline';
    default:
      return 'flame-outline';
  }
}

const ChallengesModalInner: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const {
    theme,
    now,
    profile,
    setChallengesModalOpen,
    toggleDailyChallenge,
  } = useNoorFlow();
  const { challengesGenieOrigin, challengesGenieKey } = useNoorFlowOverlays();
  const {
    hasGenieOpen,
    warpPhase,
    warpKey,
    requestClose,
    handleWarpComplete,
  } = useGenieModalWarp(challengesGenieKey, () => setChallengesModalOpen(false));

  const [confirmItem, setConfirmItem] = useState<DailyChallengeItem | null>(null);
  const confirmOpacity = useRef(new Animated.Value(0)).current;
  const confirmScale = useRef(new Animated.Value(0.96)).current;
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
      if (confirmItem) setConfirmItem(null);
      else requestClose();
      return true;
    });
    return () => sub.remove();
  }, [confirmItem, requestClose]);

  const todayKey = toDateKey(now);
  const lang = profile.language;
  const dailyChallenges = useMemo(() => getDailyChallenges(now), [todayKey]);
  const completedTodayIds = profile.logs?.[todayKey]?.completedChallenges || [];
  const doneCount = completedTodayIds.length;
  const earnedToday = doneCount * 5;

  const openConfirm = (item: DailyChallengeItem) => {
    setConfirmItem(item);
    confirmOpacity.setValue(0.65);
    confirmScale.setValue(0.96);
    Animated.parallel([
      Animated.timing(confirmOpacity, {
        toValue: 1,
        duration: 115,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(confirmScale, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const isConfirmDone = confirmItem ? completedTodayIds.includes(confirmItem.id) : false;

  return (
    <GenieWarpContainer
      warpPhase={warpPhase}
      warpKey={warpKey}
      origin={challengesGenieOrigin}
      style={styles.rootOverlay}
      onWarpComplete={handleWarpComplete}
    >
      <Animated.View
        style={[
          styles.backdrop,
          {
            backgroundColor: theme.isDark ? '#0D131F' : '#FFF5F8',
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
          <View style={styles.sheetTopBar}>
            <View style={{ flex: 1 }}>
              <View style={[styles.eyebrowPill, { backgroundColor: theme.primaryLight, borderColor: theme.borderStrong }]}>
                <Ionicons name="refresh" size={12} color={theme.primary} />
                <Text style={[styles.eyebrowText, { color: theme.primaryDark }]}>
                  {dailyChallenges.length} Daily Challenges · +5 pts each
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={requestClose}
              style={[styles.closeBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
              hitSlop={10}
            >
              <Ionicons name="close" size={19} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24, gap: 12 }}>
            {/* Header Summary Banner (mirrors sample video header) */}
            <View
              style={[
                styles.summaryBanner,
                {
                  backgroundColor: theme.primaryLight,
                  borderColor: theme.borderStrong,
                },
              ]}
            >
              <View style={styles.summaryTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.summaryTitle, { color: theme.text }]}>Challenges</Text>
                  <Text style={[styles.summarySub, { color: theme.textSecondary }]}>
                    {isFriday(now)
                      ? "Complete today’s rotating Sunnah & Jumu’ah challenges (+5 pts each)."
                      : 'Complete rotating daily Sunnah & Masjid challenges (+5 pts each).'}
                  </Text>
                </View>
                <View style={[styles.earnedBox, { backgroundColor: theme.surface, borderColor: theme.borderStrong }]}>
                  <Text style={[styles.earnedEyebrow, { color: theme.textMuted }]}>EARNED TODAY</Text>
                  <Text style={[styles.earnedPts, { color: theme.primary }]}>+{earnedToday} pts</Text>
                  <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>
                    {doneCount}/{dailyChallenges.length} done
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textSecondary }}>
                    Daily Progress (+5 pts each)
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primaryDark }}>
                    {doneCount}/{dailyChallenges.length} completed
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: theme.surface }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${Math.round((doneCount / Math.max(1, dailyChallenges.length)) * 100)}%`,
                        backgroundColor: theme.primary,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>

            {/* Daily Challenge Cards */}
            {dailyChallenges.map((item) => {
              const isDone = completedTodayIds.includes(item.id);
              const iconName = getChallengeIconName(item.icon);
              return (
                <View
                  key={item.id}
                  style={[
                    styles.chCard,
                    {
                      backgroundColor: isDone ? theme.primaryLight : theme.surface,
                      borderColor: isDone ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <View style={styles.chTop}>
                    <View
                      style={[
                        styles.chIconBox,
                        { backgroundColor: isDone ? theme.surface : theme.primaryLight },
                      ]}
                    >
                      <Ionicons
                        name={iconName === ('home-heart' as keyof typeof Ionicons.glyphMap) ? 'heart-circle-outline' : iconName}
                        size={20}
                        color={item.icon === 'jummah' ? theme.amber : theme.primary}
                      />
                    </View>
                    <View
                      style={[
                        styles.ptsChip,
                        {
                          backgroundColor: isDone ? theme.primary : theme.primaryLight,
                          borderColor: isDone ? theme.primary : theme.borderStrong,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '800',
                          color: isDone ? theme.primaryText : theme.primaryDark,
                        }}
                      >
                        +{item.points} pts
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.chCategory,
                      { color: item.icon === 'jummah' ? theme.amber : theme.primary },
                    ]}
                  >
                    {item.category}
                  </Text>
                  <Text style={[styles.chTitle, { color: theme.text }]}>{item.title}</Text>
                  <Text style={[styles.chSub, { color: theme.textSecondary }]}>{item.subtitle}</Text>

                  <TouchableOpacity
                    style={[
                      styles.chActionBtn,
                      {
                        backgroundColor: isDone ? theme.surface : theme.primaryLight,
                        borderColor: isDone ? theme.primary : theme.borderStrong,
                      },
                    ]}
                    onPress={() => openConfirm(item)}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name={isDone ? 'checkmark-circle' : 'checkmark-circle-outline'}
                      size={16}
                      color={theme.primaryDark}
                    />
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.primaryDark }}>
                      {isDone
                        ? `Completed (+${item.points} pts) · Undo?`
                        : `Slide to Complete (+${item.points} pts)`}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>

          {/* In-sheet Single-Modal Confirmation Overlay (Slide to Complete / Undo) */}
          {confirmItem && (
            <View style={[styles.confirmOverlay, { backgroundColor: theme.sheetScrim }]}>
              <Animated.View
                style={[
                  styles.confirmCard,
                  {
                    backgroundColor: theme.surfaceOpaque,
                    borderColor: theme.border,
                    opacity: confirmOpacity,
                    transform: [{ scale: confirmScale }],
                  },
                ]}
              >
                <View style={styles.confirmHeader}>
                  <Text style={[styles.chCategory, { color: theme.primary, marginTop: 0 }]}>
                    {confirmItem.category}
                  </Text>
                  <TouchableOpacity onPress={() => setConfirmItem(null)} hitSlop={10}>
                    <Ionicons name="close" size={20} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>

                <Text style={[styles.confirmTitle, { color: theme.text }]}>{confirmItem.title}</Text>
                <Text style={[styles.confirmSub, { color: theme.textSecondary }]}>
                  {confirmItem.subtitle}
                </Text>

                <View style={{ marginTop: 16 }}>
                  {isConfirmDone ? (
                    <SlideToConfirm
                      label="Slide · Mark Not Completed (-5 pts)"
                      bgColor={theme.isDark ? '#361316' : '#FEECEC'}
                      borderColor={theme.isDark ? '#6E2228' : '#F8C1C4'}
                      knobColor="#EF4444"
                      textColor={theme.isDark ? '#FCA5A5' : '#991B1B'}
                      soundVariant="unmark"
                      soundEnabled
                      onConfirm={() => {
                        void toggleDailyChallenge(todayKey, confirmItem.id, false);
                        setConfirmItem(null);
                      }}
                    />
                  ) : (
                    <SlideToConfirm
                      label="Slide · Completed (+5 pts)"
                      bgColor={theme.amberLight}
                      borderColor={theme.amberBorder}
                      knobColor={theme.primary}
                      knobIconColor={theme.primaryText}
                      textColor={theme.primaryDark}
                      soundVariant="jamaat"
                      soundEnabled
                      onConfirm={() => {
                        void toggleDailyChallenge(todayKey, confirmItem.id, true);
                        setConfirmItem(null);
                      }}
                    />
                  )}
                </View>

                <TouchableOpacity
                  style={[
                    styles.cancelBtn,
                    { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                  ]}
                  onPress={() => setConfirmItem(null)}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.textSecondary }}>
                    {tr(lang, 'cancel')}
                  </Text>
                </TouchableOpacity>
              </Animated.View>
            </View>
          )}
        </View>
      </View>
      </Animated.View>
    </GenieWarpContainer>
  );
});

export const ChallengesModal: React.FC = React.memo(() => {
  const { challengesModalOpen } = useNoorFlowOverlays();
  if (!challengesModalOpen) return null;
  return <ChallengesModalInner />;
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
  backdrop: {
    flex: 1,
  },
  sheet: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 16,
  },
  sheetTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  eyebrowPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  eyebrowText: { fontSize: 11, fontWeight: '800' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryBanner: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  summaryTitle: { fontSize: 22, fontWeight: '800' },
  summarySub: { fontSize: 12, fontWeight: '700', lineHeight: 17, marginTop: 3 },
  earnedBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'flex-end',
  },
  earnedEyebrow: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
  earnedPts: { fontSize: 20, fontWeight: '800', marginTop: 1 },
  barTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  chCard: {
    borderRadius: 20,
    borderWidth: 1.2,
    padding: 15,
  },
  chTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ptsChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  chCategory: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginTop: 10,
  },
  chTitle: { fontSize: 16, fontWeight: '800', marginTop: 3 },
  chSub: { fontSize: 12.5, fontWeight: '700', lineHeight: 17.5, marginTop: 4 },
  chActionBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  confirmOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
  },
  confirmHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  confirmTitle: { fontSize: 18, fontWeight: '800', marginTop: 6 },
  confirmSub: { fontSize: 12.5, fontWeight: '700', lineHeight: 18, marginTop: 4 },
  cancelBtn: {
    marginTop: 12,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
});
