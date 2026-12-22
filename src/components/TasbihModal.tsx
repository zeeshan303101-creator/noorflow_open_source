import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { HapticManager } from '../utils/haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { useNoorFlow, useNoorFlowOverlays } from '../context/NoorFlowContext';
import { useGlassOverlayBlurTarget } from '../context/GlassBlurContext';
import { GLASS_LEVELS, isLegacyAndroidBlurFallback } from '../theme/theme';
import { TasbihPhrase } from '../types/noorflow';
import { playTasbihDroplet } from '../utils/soundEffects';
import { advanceTasbihTap } from '../utils/tasbihEngine';
import { GenieWarpContainer, useGenieModalWarp } from './GenieWarpView';

export const TASBIH_SETS: Array<{
  id: TasbihPhrase;
  label: string;
  arabic: string;
  target: number;
}> = [
  { id: 'subhanallah', label: 'SubhanAllah', arabic: 'سُبْحَانَ اللَّه', target: 33 },
  { id: 'alhamdulillah', label: 'Alhamdulillah', arabic: 'الْحَمْدُ لِلَّه', target: 33 },
  { id: 'allahuakbar', label: 'Allahu Akbar', arabic: 'اللَّهُ أَكْبَر', target: 34 },
  { id: 'astaghfirullah', label: 'Astaghfirullah', arabic: 'أَسْتَغْفِرُ اللَّه', target: 33 },
];

export function countCompletedTasbihSets(
  counts: Partial<Record<TasbihPhrase, number>> | undefined
): number {
  if (!counts) return 0;
  return TASBIH_SETS.filter((item) => (counts[item.id] || 0) >= item.target).length;
}

const EMPTY_COUNTS: Record<TasbihPhrase, number> = {
  subhanallah: 0,
  alhamdulillah: 0,
  allahuakbar: 0,
  astaghfirullah: 0,
};

const TASBIH_ENGINE_ITEMS = TASBIH_SETS.map((s) => ({ key: s.id, target: s.target }));

const TasbihModalInner: React.FC = React.memo(() => {
  const {
    theme,
    profile,
    stats,
    setTasbihModalOpen,
    incrementTasbih,
    flushTasbihUpdates,
    completeTasbihRound,
    resetTasbihCounts,
    updateProfile,
  } = useNoorFlow();
  const { tasbihGenieOrigin, tasbihGenieKey } = useNoorFlowOverlays();
  const {
    hasGenieOpen,
    warpPhase,
    warpKey,
    requestClose,
    handleWarpComplete,
  } = useGenieModalWarp(tasbihGenieKey, () => setTasbihModalOpen(false));

  const [activePhrase, setActivePhrase] = useState<TasbihPhrase>(
    profile.tasbih?.activePhrase || 'subhanallah'
  );
  const [localCounts, setLocalCounts] = useState<Record<TasbihPhrase, number>>(
    () => ({ ...EMPTY_COUNTS, ...(profile.tasbih?.counts || {}) })
  );
  const localCountsRef = useRef<Record<TasbihPhrase, number>>({
    ...EMPTY_COUNTS,
    ...(profile.tasbih?.counts || {}),
  });
  const activePhraseRef = useRef<TasbihPhrase>(profile.tasbih?.activePhrase || 'subhanallah');
  const [soundOn, setSoundOn] = useState(profile.tasbih?.soundEnabled ?? true);

  const backdropOpacity = useRef(new Animated.Value(hasGenieOpen ? 1 : 0.6)).current;
  const cardSlide = useRef(new Animated.Value(hasGenieOpen ? 0 : 12)).current;
  const cardScale = useRef(new Animated.Value(hasGenieOpen ? 1 : 0.96)).current;
  const cardOpacity = useRef(new Animated.Value(hasGenieOpen ? 1 : 0.7)).current;
  const tapScale = useRef(new Animated.Value(1)).current;
  const rippleScale = useRef(new Animated.Value(0.95)).current;
  const rippleOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (hasGenieOpen) {
      backdropOpacity.setValue(1);
      cardSlide.setValue(0);
      cardScale.setValue(1);
      cardOpacity.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 115,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardSlide, {
        toValue: 0,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardScale, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 115,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [hasGenieOpen, backdropOpacity, cardSlide, cardScale, cardOpacity]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void flushTasbihUpdates();
      requestClose();
      return true;
    });
    return () => sub.remove();
  }, [flushTasbihUpdates, requestClose]);

  const counts = localCounts;
  const completedSets = countCompletedTasbihSets(counts);
  const canClaimDone = completedSets >= 3;
  const allFourComplete = completedSets >= 4;
  const activeItem = TASBIH_SETS.find((p) => p.id === activePhrase) || TASBIH_SETS[0];
  const currentVal = counts[activeItem.id] || 0;
  const clampedCurrent = Math.min(currentVal, activeItem.target);
  const tasbihRatio = Math.min(1, Math.max(0, clampedCurrent / Math.max(1, activeItem.target)));
  const tasbihRingCirc = 2 * Math.PI * 102;
  const tasbihRingOffset = tasbihRingCirc * (1 - tasbihRatio);

  const handleClose = () => {
    void flushTasbihUpdates();
    requestClose();
  };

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

  const handleSelectPhrase = (phrase: TasbihPhrase) => {
    activePhraseRef.current = phrase;
    setActivePhrase(phrase);
  };

  const handleTap = () => {
    const step = advanceTasbihTap(
      TASBIH_ENGINE_ITEMS,
      localCountsRef.current,
      activePhraseRef.current
    );
    if (!step.didIncrement || !step.incrementedKey) {
      HapticManager.success();
      return;
    }

    localCountsRef.current = step.nextCounts;
    if (step.nextKey !== activePhraseRef.current) {
      activePhraseRef.current = step.nextKey;
      setActivePhrase(step.nextKey);
    }
    setLocalCounts(step.nextCounts);

    if (soundOn) {
      playTasbihDroplet(step.milestone || step.allComplete);
    }
    if (step.milestone || step.allComplete) {
      HapticManager.success();
    } else {
      HapticManager.tap();
    }

    triggerBeadAnimation();
    incrementTasbih(step.incrementedKey, false);
  };

  const handleToggleSound = () => {
    const nextSound = !soundOn;
    setSoundOn(nextSound);
    updateProfile({
      tasbih: { ...profile.tasbih, counts: localCountsRef.current, soundEnabled: nextSound },
    }).catch(() => {});
  };

  const handleReset = () => {
    const zero = { ...EMPTY_COUNTS };
    localCountsRef.current = zero;
    activePhraseRef.current = 'subhanallah';
    setLocalCounts(zero);
    setActivePhrase('subhanallah');
    resetTasbihCounts();
  };

  const handleDone = async () => {
    if (!canClaimDone) return;
    if (soundOn) {
      playTasbihDroplet(true);
    }
    await completeTasbihRound();
    const zero = { ...EMPTY_COUNTS };
    localCountsRef.current = zero;
    activePhraseRef.current = 'subhanallah';
    setLocalCounts(zero);
    setActivePhrase('subhanallah');
    requestClose();
  };

  const overlayBlurTarget = useGlassOverlayBlurTarget();
  return (
    <GenieWarpContainer
      warpPhase={warpPhase}
      warpKey={warpKey}
      origin={tasbihGenieOrigin}
      style={styles.rootOverlay}
      onWarpComplete={handleWarpComplete}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: backdropOpacity }]}>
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
          <View style={styles.header}>
            <View style={[styles.badge, { backgroundColor: theme.primaryLight }]}>
              <View style={[styles.dot, { backgroundColor: theme.primary }]} />
              <Text style={[styles.badgeTxt, { color: theme.primaryDark }]}>
                DIGITAL TASBIH · {completedSets}/4 COMPLETE
              </Text>
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity onPress={handleToggleSound} style={styles.iconBtn}>
                <Ionicons
                  name={soundOn ? 'volume-high-outline' : 'volume-mute-outline'}
                  size={18}
                  color={soundOn ? theme.primary : theme.textMuted}
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleClose} style={styles.iconBtn}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <Text style={[styles.title, { color: theme.text }]}>Tasbih & Dhikr</Text>
          <Text style={[styles.sub, { color: theme.textMuted }]}>
            All-Time: {stats.tasbihPoints} pts ({stats.allTimeDhikr} dhikr) · Complete 3+ Tasbih for +1 pt
          </Text>

          <View style={styles.pillsGrid}>
            {TASBIH_SETS.map((ph) => {
              const raw = counts[ph.id] || 0;
              const shown = Math.min(raw, ph.target);
              const done = raw >= ph.target;
              const selected = ph.id === activeItem.id;
              return (
                <TouchableOpacity
                  key={ph.id}
                  style={[
                    styles.phrasePill,
                    {
                      backgroundColor: done || selected
                        ? theme.isDark
                          ? theme.inkPrimary
                          : theme.primary
                        : theme.isDark
                          ? theme.surfaceSoft
                          : 'rgba(255, 255, 255, 0.72)',
                      borderColor: done || selected ? (theme.isDark ? theme.inkPrimary : theme.primary) : theme.border,
                    },
                  ]}
                  onPress={() => handleSelectPhrase(ph.id)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '600',
                      color: done || selected ? (theme.isDark ? '#1C2331' : '#FFFFFF') : theme.textSecondary,
                    }}
                    numberOfLines={1}
                  >
                    {done ? '✓ ' : ''}{ph.label}
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      fontVariant: ['tabular-nums'],
                      color: done || selected ? (theme.isDark ? '#1C2331' : '#FFE4E9') : theme.textMuted,
                      marginTop: 2,
                    }}
                  >
                    {shown}/{ph.target}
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
                  borderColor: theme.warmTangerine,
                  opacity: rippleOpacity,
                  transform: [{ scale: rippleScale }],
                },
              ]}
            />
            <Animated.View style={{ transform: [{ scale: tapScale }], alignItems: 'center', justifyContent: 'center' }}>
              <Svg
                width={220}
                height={220}
                viewBox="0 0 220 220"
                style={{ position: 'absolute' }}
                pointerEvents="none"
              >
                <Circle
                  cx="110"
                  cy="110"
                  r="102"
                  stroke={theme.isDark ? 'rgba(255, 255, 255, 0.14)' : theme.mutedChampagne}
                  strokeWidth="6"
                  fill="none"
                />
                <Circle
                  cx="110"
                  cy="110"
                  r="102"
                  stroke={theme.primary}
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={`${tasbihRingCirc} ${tasbihRingCirc}`}
                  strokeDashoffset={tasbihRingOffset}
                  transform="rotate(-90 110 110)"
                />
              </Svg>
              <LinearGradient
                colors={
                  theme.isDark
                    ? ['#323D52', '#1C2331']
                    : ['rgba(255, 255, 255, 0.92)', 'rgba(255, 236, 239, 0.56)']
                }
                start={{ x: 0.15, y: 0 }}
                end={{ x: 0.85, y: 1 }}
                style={[
                  styles.circleBtn,
                  {
                    borderColor: theme.isDark ? 'rgba(255, 255, 255, 0.28)' : '#FFFFFF',
                    shadowColor: '#7E0E3E',
                    shadowOffset: { width: 0, height: 10 },
                    shadowOpacity: 0.14,
                    shadowRadius: 18,
                    elevation: 6,
                  },
                ]}
                accessible
                accessibilityRole="button"
                onStartShouldSetResponder={() => true}
                onResponderTerminationRequest={() => false}
                onResponderGrant={handleTap}
              >
                <Text style={[styles.arabicText, { color: theme.isDark ? '#FFF8DC' : theme.goldText }]}>
                  {activeItem.arabic}
                </Text>
                <Text style={[styles.dhikrName, { color: theme.isDark ? '#E8D4A5' : theme.goldText }]}>
                  {activeItem.label}
                </Text>
                <Text style={[styles.bigCount, { color: theme.textPrimary, fontVariant: ['tabular-nums'] }]}>
                  {clampedCurrent}
                  <Text style={{ fontSize: 18, fontWeight: '600', color: theme.textSecondary }}>
                    /{activeItem.target}
                  </Text>
                </Text>
                <Text style={[styles.tapHint, { color: theme.textSecondary }]}>
                  {allFourComplete
                    ? 'ALL 4 COMPLETE · TAP DONE (+1 PT)'
                    : soundOn
                    ? 'TAP · DROPLET SOUND & HAPTICS'
                    : 'TAP · HAPTICS ACTIVE'}
                </Text>
              </LinearGradient>
            </Animated.View>
          </View>

          {!canClaimDone && (
            <Text style={[styles.progressHint, { color: theme.textMuted }]}>
              Complete {3 - completedSets} more Tasbih {3 - completedSets === 1 ? 'set' : 'sets'} to unlock Done (+1 pt)
            </Text>
          )}

          <View style={styles.footerActions}>
            <TouchableOpacity
              style={[
                styles.resetBtn,
                { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
              ]}
              onPress={handleReset}
              activeOpacity={0.8}
            >
              <Ionicons name="refresh-outline" size={16} color={theme.textSecondary} />
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSecondary }}>
                Reset
              </Text>
            </TouchableOpacity>

            {canClaimDone && (
              <TouchableOpacity
                style={[styles.doneBtn, { backgroundColor: theme.primary }]}
                onPress={handleDone}
                activeOpacity={0.85}
              >
                <Ionicons name="checkmark-circle" size={17} color={theme.primaryText} />
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.primaryText }}>
                  Done (+1 pt)
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>
      </View>
      </Animated.View>
    </GenieWarpContainer>
  );
});

export const TasbihModal: React.FC = React.memo(() => {
  const { tasbihModalOpen } = useNoorFlowOverlays();
  if (!tasbihModalOpen) return null;
  return <TasbihModalInner />;
});

const styles = StyleSheet.create({
  rootOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 90,
    elevation: 22,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(36, 25, 27, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 26,
    borderWidth: 1,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  badgeTxt: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconBtn: { padding: 6, borderRadius: 10 },
  title: { fontSize: 18, fontWeight: '800', marginTop: 10 },
  sub: { fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  pillsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  phrasePill: {
    width: '48.7%',
    borderRadius: 14,
    borderWidth: 1.2,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  circleWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  rippleRing: {
    position: 'absolute',
    width: 196,
    height: 196,
    borderRadius: 98,
    borderWidth: 2.5,
  },
  circleBtn: {
    width: 196,
    height: 196,
    borderRadius: 98,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 3,
  },
  arabicText: { fontSize: 22, fontWeight: '800' },
  dhikrName: { fontSize: 12, fontWeight: '700' },
  bigCount: { fontSize: 38, fontWeight: '800' },
  tapHint: { fontSize: 9.5, fontWeight: '800', textAlign: 'center' },
  progressHint: { fontSize: 11.5, fontWeight: '700', textAlign: 'center', marginBottom: 10 },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  resetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  doneBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
  },
});
