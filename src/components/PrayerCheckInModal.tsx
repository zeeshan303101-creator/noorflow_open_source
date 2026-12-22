import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { HapticManager } from '../utils/haptics';
import { useNoorFlow, useNoorFlowOverlays } from '../context/NoorFlowContext';
import { useGlassOverlayBlurTarget } from '../context/GlassBlurContext';
import { GLASS_LEVELS, isLegacyAndroidBlurFallback } from '../theme/theme';
import { SlideToConfirm } from './SlideToConfirm';
import { tr } from '../data/i18n';
import { PrayerName, TasbihPhrase } from '../types/noorflow';
import { formatTime12h, getPrayerDisplayLabel, getPrayerSlot } from '../utils/prayerTimes';
import { playTasbihDroplet } from '../utils/soundEffects';
import { advanceTasbihTap } from '../utils/tasbihEngine';

type DhikrKey = 'subhanallah' | 'alhamdulillah' | 'allahuakbar';

const DHIKR_ITEMS: Array<{ key: DhikrKey; label: string; arabic: string; target: number }> = [
  { key: 'subhanallah', label: 'SubhanAllah', arabic: 'سُبْحَانَ اللَّه', target: 33 },
  { key: 'alhamdulillah', label: 'Alhamdulillah', arabic: 'الْحَمْدُ لِلَّه', target: 33 },
  { key: 'allahuakbar', label: 'Allahu Akbar', arabic: 'اللَّهُ أَكْبَر', target: 34 },
];

/**
 * Unified single-Modal overlay for Prayer Check-In -> Post-Salah Tasbih.
 * Rendering both phases inside one Modal eliminates Android dual-Dialog flicker/popup glitches.
 */
const PrayerCheckInModalInner: React.FC<{
  checkInTarget: { dateKey: string; prayer: PrayerName } | null;
  tasbihPrompt: { prayer: PrayerName; mode: 'Jamaat' | 'Qaza' } | null;
}> = React.memo(({ checkInTarget, tasbihPrompt }) => {
  const {
    theme,
    now,
    profile,
    activeMasjid,
    closeCheckIn,
    closeTasbihPrompt,
    updatePrayerStatus,
    incrementTasbih,
    flushTasbihUpdates,
  } = useNoorFlow();
  const overlayBlurTarget = useGlassOverlayBlurTarget();

  const [activeKey, setActiveKey] = useState<DhikrKey>('subhanallah');
  const [counts, setCounts] = useState<Record<DhikrKey, number>>({
    subhanallah: 0,
    alhamdulillah: 0,
    allahuakbar: 0,
  });
  const countsRef = useRef<Record<DhikrKey, number>>({
    subhanallah: 0,
    alhamdulillah: 0,
    allahuakbar: 0,
  });
  const activeKeyRef = useRef<DhikrKey>('subhanallah');
  const [soundOn, setSoundOn] = useState(profile.tasbih?.soundEnabled ?? true);

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const cardSlide = useRef(new Animated.Value(16)).current;
  const cardScale = useRef(new Animated.Value(0.95)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const dismissingRef = useRef(false);

  const tapScale = useRef(new Animated.Value(1)).current;
  const rippleScale = useRef(new Animated.Value(0.95)).current;
  const rippleOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    dismissingRef.current = false;
    backdropOpacity.setValue(0);
    cardSlide.setValue(14);
    cardScale.setValue(0.96);
    cardOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardSlide, {
        toValue: 0,
        duration: 135,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardScale, {
        toValue: 1,
        duration: 135,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [checkInTarget, tasbihPrompt, backdropOpacity, cardSlide, cardScale, cardOpacity]);

  const dismissSmoothly = (afterDismiss?: () => void) => {
    if (dismissingRef.current) return;
    dismissingRef.current = true;
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 95,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardOpacity, {
        toValue: 0,
        duration: 95,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardSlide, {
        toValue: 10,
        duration: 95,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardScale, {
        toValue: 0.96,
        duration: 95,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      closeTasbihPrompt();
      closeCheckIn();
      if (afterDismiss) {
        requestAnimationFrame(afterDismiss);
      }
    });
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void flushTasbihUpdates();
      closeCheckIn();
      closeTasbihPrompt();
      return true;
    });
    return () => sub.remove();
  }, [flushTasbihUpdates, closeCheckIn, closeTasbihPrompt]);

  useEffect(() => {
    if (tasbihPrompt) {
      const zero = { subhanallah: 0, alhamdulillah: 0, allahuakbar: 0 };
      countsRef.current = zero;
      activeKeyRef.current = 'subhanallah';
      setActiveKey('subhanallah');
      setCounts(zero);
    }
  }, [tasbihPrompt]);

  const handleCloseAll = () => {
    void flushTasbihUpdates();
    closeCheckIn();
    closeTasbihPrompt();
  };

  // Phase 2: Post-Salah Tasbih (shown immediately after Jamaat or Qaza slide)
  if (tasbihPrompt) {
    const currentItem = DHIKR_ITEMS.find((d) => d.key === activeKey)!;
    const totalCount = counts.subhanallah + counts.alhamdulillah + counts.allahuakbar;

    const triggerBeadAnimation = () => {
      tapScale.stopAnimation();
      tapScale.setValue(0.94);
      Animated.timing(tapScale, {
        toValue: 1,
        duration: 75,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();

      rippleScale.stopAnimation();
      rippleOpacity.stopAnimation();
      rippleScale.setValue(0.97);
      rippleOpacity.setValue(0.42);
      Animated.parallel([
        Animated.timing(rippleScale, {
          toValue: 1.22,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(rippleOpacity, {
          toValue: 0,
          duration: 210,
          useNativeDriver: true,
        }),
      ]).start();
    };

    const handleSelectKey = (key: DhikrKey) => {
      activeKeyRef.current = key;
      setActiveKey(key);
    };

    const handleTap = () => {
      const step = advanceTasbihTap(DHIKR_ITEMS, countsRef.current, activeKeyRef.current);
      if (!step.didIncrement || !step.incrementedKey) return;

      countsRef.current = step.nextCounts;
      if (step.nextKey !== activeKeyRef.current) {
        activeKeyRef.current = step.nextKey;
        setActiveKey(step.nextKey);
      }
      setCounts(step.nextCounts);

      // Crisp crystal water-bead droplet distinct from Prayer Check-In slide sound
      if (soundOn) {
        playTasbihDroplet(step.milestone || step.allComplete);
      }

      if (profile.chatHapticsEnabled ?? true) {
        if (step.milestone || step.allComplete) {
          HapticManager.success();
        } else {
          HapticManager.tap();
        }
      }

      triggerBeadAnimation();
      incrementTasbih(step.incrementedKey as TasbihPhrase, step.allComplete);
    };

    const handleReset = () => {
      const zero = { subhanallah: 0, alhamdulillah: 0, allahuakbar: 0 };
      countsRef.current = zero;
      activeKeyRef.current = 'subhanallah';
      setCounts(zero);
      setActiveKey('subhanallah');
    };

    return (
      <Animated.View style={[styles.rootOverlay, { opacity: backdropOpacity }]}>
        {overlayBlurTarget && !isLegacyAndroidBlurFallback && (
          <BlurView
            blurTarget={overlayBlurTarget}
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={GLASS_LEVELS.G3.blur}
            blurReductionFactor={2}
            tint={theme.isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}
        <View style={[styles.backdrop, { backgroundColor: theme.sheetScrim }]}>
          <Animated.View
            style={[
              styles.tasbihCard,
              {
                overflow: 'hidden',
                shadowColor: theme.shadowColor,
                backgroundColor: theme.isDark
                  ? GLASS_LEVELS.G3.fillDark
                  : isLegacyAndroidBlurFallback
                    ? GLASS_LEVELS.G3.fillLightFallback
                    : GLASS_LEVELS.G3.fillLight,
                borderColor: theme.isDark ? GLASS_LEVELS.G3.borderDark : GLASS_LEVELS.G3.borderLight,
                opacity: cardOpacity,
                transform: [{ translateY: cardSlide }, { scale: cardScale }],
              },
            ]}
          >
            <View style={styles.topRow}>
              <View style={[styles.loggedBadge, { backgroundColor: theme.primaryLight }]}>
                <View style={[styles.dot, { backgroundColor: theme.primary }]} />
                <Text style={[styles.loggedText, { color: theme.primaryDark }]}>
                  {tasbihPrompt.prayer.toUpperCase()} ({tasbihPrompt.mode.toUpperCase()}) LOGGED · POST-SALAH TASBIH
                </Text>
              </View>
              <View style={styles.iconActions}>
                <TouchableOpacity onPress={() => setSoundOn((s) => !s)} style={styles.smallBtn}>
                  <Ionicons
                    name={soundOn ? 'volume-high-outline' : 'volume-mute-outline'}
                    size={17}
                    color={soundOn ? theme.primary : theme.textMuted}
                  />
                </TouchableOpacity>
                <TouchableOpacity onPress={handleReset} style={styles.smallBtn}>
                  <Ionicons name="refresh-outline" size={17} color={theme.textMuted} />
                </TouchableOpacity>
                <TouchableOpacity onPress={handleCloseAll} style={styles.smallBtn}>
                  <Ionicons name="close" size={18} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={[styles.tasbihTitle, { color: theme.text, textAlign: 'center', marginTop: 4 }]}>
              Tasbih-e-Fatimah (Tap Any First)
            </Text>

            <View style={styles.pillsRow}>
              {DHIKR_ITEMS.map((item) => {
                const selected = item.key === activeKey;
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: selected ? theme.primaryLight : theme.surfaceSoft,
                        borderColor: selected ? theme.primary : theme.border,
                      },
                    ]}
                    onPress={() => handleSelectKey(item.key)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.pillTitle,
                        { color: selected ? theme.primaryDark : theme.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                    <Text style={[styles.pillCount, { color: theme.textMuted }]}>
                      {counts[item.key]}/{item.target}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.circleWrap}>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.rippleRing,
                  {
                    borderColor: theme.primary,
                    opacity: rippleOpacity,
                    transform: [{ scale: rippleScale }],
                  },
                ]}
              />
              <Animated.View style={{ transform: [{ scale: tapScale }] }}>
                <View
                  style={[
                    styles.circleBtn,
                    { backgroundColor: theme.primaryLight, borderColor: theme.primary },
                  ]}
                  accessible
                  accessibilityRole="button"
                  onStartShouldSetResponder={() => true}
                  onResponderTerminationRequest={() => false}
                  onResponderGrant={handleTap}
                >
                  <Text style={[styles.arabicText, { color: theme.text }]}>{currentItem.arabic}</Text>
                  <Text style={[styles.dhikrName, { color: theme.textSecondary }]}>
                    {currentItem.label}
                  </Text>
                  <Text style={[styles.bigCount, { color: theme.primary }]}>
                    {counts[activeKey]}
                    <Text style={[styles.targetCount, { color: theme.textMuted }]}>
                      /{currentItem.target}
                    </Text>
                  </Text>
                  <Text style={[styles.hapticHint, { color: theme.primaryDark }]}>
                    {soundOn ? 'TAP · DROPLET SOUND & HAPTICS' : 'TAP · HAPTICS ACTIVE'}
                  </Text>
                </View>
              </Animated.View>
            </View>

            <View style={styles.footerRow}>
              <Text style={[styles.totalLabel, { color: theme.textMuted }]}>Total Progress</Text>
              <View style={styles.footerRight}>
                <Text style={[styles.totalVal, { color: theme.text }]}>{totalCount} / 100</Text>
                <TouchableOpacity
                  style={[styles.skipBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
                  onPress={handleCloseAll}
                >
                  <Text style={[styles.skipText, { color: theme.text }]}>
                    {totalCount === 100 ? 'Done' : 'Skip'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>
        </View>
      </Animated.View>
    );
  }

  // Phase 1: Prayer Check-In Slider Card
  const { dateKey, prayer } = checkInTarget!;
  const currentStatus = profile.logs?.[dateKey]?.prayers?.[prayer] ?? 'pending';
  const isAlreadyMarked = currentStatus !== 'pending';
  const slot = getPrayerSlot(activeMasjid, prayer, now);
  const labelMeta = getPrayerDisplayLabel(prayer, now);

  const handleJamaat = () => {
    dismissSmoothly(() => {
      void updatePrayerStatus(dateKey, prayer, 'prayed');
    });
  };

  const handleQaza = () => {
    dismissSmoothly(() => {
      void updatePrayerStatus(dateKey, prayer, 'qaza');
    });
  };

  const handleUnmark = () => {
    dismissSmoothly(() => {
      void updatePrayerStatus(dateKey, prayer, 'pending');
    });
  };

  return (
    <Animated.View style={[styles.rootOverlay, { opacity: backdropOpacity }]}>
      {overlayBlurTarget && !isLegacyAndroidBlurFallback && (
        <BlurView
          blurTarget={overlayBlurTarget}
          blurMethod="dimezisBlurViewSdk31Plus"
          intensity={GLASS_LEVELS.G3.blur}
          blurReductionFactor={4}
          tint={theme.isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      <View style={[styles.backdrop, { backgroundColor: theme.sheetScrim }]}>
        <Animated.View
          style={[
            styles.card,
            {
              overflow: 'hidden',
              shadowColor: theme.shadowColor,
              backgroundColor: theme.isDark
                ? GLASS_LEVELS.G3.fillDark
                : isLegacyAndroidBlurFallback
                  ? GLASS_LEVELS.G3.fillLightFallback
                  : GLASS_LEVELS.G3.fillLight,
              borderColor: theme.isDark ? GLASS_LEVELS.G3.borderDark : GLASS_LEVELS.G3.borderLight,
              opacity: cardOpacity,
              transform: [{ translateY: cardSlide }, { scale: cardScale }],
            },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={[styles.eyebrow, { color: theme.primary }]}>PRAYER CHECK-IN</Text>
            <TouchableOpacity onPress={() => dismissSmoothly()} delayPressIn={0} hitSlop={10}>
              <Ionicons name="close" size={20} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.title, { color: theme.text }]}>
            Check In · {labelMeta.label.replace(' (Zohar)', '')}{' '}
            <Text style={[styles.arabic, { color: theme.textMuted }]}>{labelMeta.arabic}</Text>
          </Text>

          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            {dateKey} · Azaan {formatTime12h(slot.azaan)} · Choose Jamaat or Qaza below
          </Text>

          <View style={styles.sliders}>
            <SlideToConfirm
              label="Slide · With Jamaat (+10 pts)"
              bgColor={theme.isDark ? theme.emeraldSoft : 'rgba(255, 236, 239, 0.92)'}
              borderColor={theme.isDark ? 'rgba(100, 116, 139, 0.36)' : 'rgba(184, 59, 102, 0.24)'}
              knobColor={theme.isDark ? '#E2E8F0' : theme.primary}
              knobIconColor={theme.isDark ? '#1E293B' : '#FFFFFF'}
              textColor={theme.primaryDark}
              soundVariant="jamaat"
              soundEnabled
              onConfirm={handleJamaat}
            />

            <SlideToConfirm
              label="Slide · Qaza Prayer (+5 pts)"
              bgColor={theme.isDark ? theme.peachPale : '#FFD9E3'}
              borderColor={theme.isDark ? 'rgba(246, 181, 142, 0.55)' : 'rgba(142, 75, 99, 0.25)'}
              knobColor={theme.isDark ? '#B3673B' : theme.goldText}
              textColor={theme.amber}
              soundVariant="qaza"
              soundEnabled
              onConfirm={handleQaza}
            />

            {isAlreadyMarked && (
              <SlideToConfirm
                label="Slide · Unmark / Reset (0 pts)"
                bgColor={theme.isDark ? '#361316' : '#FEECEC'}
                borderColor={theme.isDark ? '#6E2228' : '#F8C1C4'}
                knobColor="#EF4444"
                textColor={theme.isDark ? '#FCA5A5' : '#991B1B'}
                soundVariant="unmark"
                soundEnabled
                onConfirm={handleUnmark}
              />
            )}
          </View>

          <Text style={[styles.hint, { color: theme.textMuted }]}>
            Slide all the way to the right to confirm
          </Text>

          <TouchableOpacity
            style={[styles.cancelBtn, { borderColor: theme.border, backgroundColor: theme.surfaceSoft }]}
            delayPressIn={0}
            onPress={() => dismissSmoothly()}
            activeOpacity={0.8}
          >
            <Text style={[styles.cancelText, { color: theme.textSecondary }]}>
              {tr(profile.language, 'cancel')}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Animated.View>
  );
});

export const PrayerCheckInModal: React.FC = React.memo(() => {
  const { checkInTarget, tasbihPrompt } = useNoorFlowOverlays();
  if (!checkInTarget && !tasbihPrompt) return null;
  return <PrayerCheckInModalInner checkInTarget={checkInTarget} tasbihPrompt={tasbihPrompt} />;
});

const styles = StyleSheet.create({
  rootOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 95,
    elevation: 23,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(36, 25, 27, 0.34)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 0,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 4 },
  arabic: { fontSize: 17, fontWeight: '700' },
  subtitle: { fontSize: 12.5, fontWeight: '700', marginBottom: 16 },
  sliders: { gap: 10, marginBottom: 12 },
  hint: { textAlign: 'center', fontSize: 12, fontWeight: '700', marginBottom: 14 },
  cancelBtn: { height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 14, fontWeight: '700' },
  // Tasbih Card
  tasbihCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 26,
    borderWidth: 1,
    padding: 18,
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 0,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  loggedBadge: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  loggedText: { fontSize: 10, fontWeight: '800', flexShrink: 1 },
  iconActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  smallBtn: { padding: 4 },
  tasbihTitle: { fontSize: 18, fontWeight: '800', marginBottom: 14 },
  pillsRow: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  pill: { flex: 1, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 14, borderWidth: 1.5, alignItems: 'center' },
  pillTitle: { fontSize: 11.5, fontWeight: '800' },
  pillCount: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  circleWrap: { alignItems: 'center', justifyContent: 'center', marginVertical: 12 },
  rippleRing: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 2,
  },
  circleBtn: { width: 190, height: 190, borderRadius: 95, borderWidth: 4, alignItems: 'center', justifyContent: 'center', padding: 12 },
  arabicText: { fontSize: 22, fontWeight: '700', marginBottom: 2 },
  dhikrName: { fontSize: 12.5, fontWeight: '700', marginBottom: 4 },
  bigCount: { fontSize: 34, fontWeight: '800' },
  targetCount: { fontSize: 18, fontWeight: '700' },
  hapticHint: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4, marginTop: 4, textAlign: 'center' },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  totalLabel: { fontSize: 13, fontWeight: '700' },
  footerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  totalVal: { fontSize: 13.5, fontWeight: '700' },
  skipBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  skipText: { fontSize: 13, fontWeight: '700' },
});
