import React, { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  PanResponder,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurTargetView } from 'expo-blur';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { NoorFlowProvider, useNoorFlow, useNoorFlowAlerts, useNoorFlowOverlays, useNoorFlowTab } from './src/context/NoorFlowContext';
import { LiquidGlassCard } from './src/components/LiquidGlassCard';
import { GenieWarpContainer, GenieWarpPhase } from './src/components/GenieWarpView';
import { GlassBlurProvider } from './src/context/GlassBlurContext';
import { AppErrorBoundary } from './src/components/AppErrorBoundary';
import { SkeletonLoader } from './src/components/GlassPrimitives';
import { GlassOverlayOutlet } from './src/utils/glassOverlayPortal';
import { MOTION, useReducedMotion } from './src/utils/motion';
import { HapticManager } from './src/utils/haptics';
import { HeaderBar } from './src/components/HeaderBar';
import { BottomNav } from './src/components/BottomNav';
import { PrayersScreen } from './src/screens/PrayersScreen';
import { TimingsScreen } from './src/screens/TimingsScreen';
import { RanksScreen } from './src/screens/RanksScreen';
import { AccountScreen } from './src/screens/AccountScreen';
import { PrayerCheckInModal } from './src/components/PrayerCheckInModal';
import { TasbihModal } from './src/components/TasbihModal';
import { ChallengesModal } from './src/components/ChallengesModal';
import { RankingSystemModal } from './src/components/RankingSystemModal';
import { AlertsPopover } from './src/components/AlertsPopover';
import { CommunityChatModal } from './src/components/CommunityChatModal';
import { AccountSubModalKey, AccountSubModals } from './src/components/AccountSubModals';
import { HonestyPledgeScreen } from './src/components/HonestyPledgeScreen';
import { GoogleSignInScreen, canUseOfflinePreview } from './src/components/GoogleSignInScreen';
import { OnboardingScreen } from './src/components/OnboardingScreen';
import { StartupSplash } from './src/components/StartupSplash';
import { AmbientAuraBackdrop } from './src/components/AmbientAuraBackdrop';
import { BlockedAccountScreen } from './src/components/BlockedAccountScreen';
import { ForceUpdateScreen } from './src/components/ForceUpdateScreen';
import { TabKey } from './src/types/noorflow';
import { isTabSwipeLocked } from './src/utils/tabSwipeLock';

const TAB_KEYS: TabKey[] = ['prayers', 'timings', 'ranks', 'account'];
const TAB_ORDER: Record<TabKey, number> = {
  prayers: 0,
  timings: 1,
  ranks: 2,
  account: 3,
};
const PREMIUM_TAP_EASING = MOTION.easeOutCubic;
const PREMIUM_SWIPE_EASING = Easing.bezier(0.22, 0.68, 0.24, 1);

const TabPager: React.FC<{
  onOpenSubModal: (key: AccountSubModalKey) => void;
  onSelectTab: (tab: TabKey) => void;
}> = React.memo(
  ({ onOpenSubModal, onSelectTab }) => {
    const { activeTab } = useNoorFlowTab();
    const { timingsGenieOrigin, timingsGenieKey } = useNoorFlowOverlays();
    const { theme } = useNoorFlow();
    const reducedMotion = useReducedMotion();
    const { width: winW } = useWindowDimensions();
    const safeWinW = Math.max(1, winW);
    const activeIndex = TAB_ORDER[activeTab];

    const [timingsWarpPhase, setTimingsWarpPhase] = useState<GenieWarpPhase>('idle');
    const prevTimingsGenieKeyRef = useRef(timingsGenieKey);

    const [mountedTabs, setMountedTabs] = useState<Record<TabKey, boolean>>({
      prayers: true,
      timings: false,
      ranks: false,
      account: false,
    });

    const slideAnim = useRef(new Animated.Value(activeIndex)).current;
    const activeIndexRef = useRef(activeIndex);
    activeIndexRef.current = activeIndex;
    const winWRef = useRef(safeWinW);
    winWRef.current = safeWinW;
    const setActiveTabRef = useRef(onSelectTab);
    setActiveTabRef.current = onSelectTab;
    const dragStartIndexRef = useRef(activeIndex);
    const prevTabIndexRef = useRef(activeIndex);
    const currentSlideRef = useRef(activeIndex);
    const swipedThisTurnRef = useRef(false);

    useEffect(() => {
      const id = slideAnim.addListener(({ value }) => {
        currentSlideRef.current = value;
      });
      return () => slideAnim.removeListener(id);
    }, [slideAnim]);

    // Pre-mount neighbor tabs incrementally after first frame paints so startup avoids a 4-screen mount spike
    useEffect(() => {
      const timers: ReturnType<typeof setTimeout>[] = [];
      let raf1 = 0;
      let raf2 = 0;
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          const order: TabKey[] = ['timings', 'ranks', 'account'];
          order.forEach((tab, idx) => {
            const t = setTimeout(() => {
              setMountedTabs((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
            }, 90 + idx * 120);
            timers.push(t);
          });
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
        timers.forEach(clearTimeout);
      };
    }, []);

    useEffect(() => {
      setMountedTabs((prev) => (prev[activeTab] ? prev : { ...prev, [activeTab]: true }));
      const targetIdx = TAB_ORDER[activeTab];
      const fromSwipe = swipedThisTurnRef.current;
      swipedThisTurnRef.current = false;
      prevTabIndexRef.current = targetIdx;

      const launchedByGenie =
        activeTab === 'timings' &&
        timingsGenieKey > 0 &&
        timingsGenieKey !== prevTimingsGenieKeyRef.current;
      if (timingsGenieKey !== prevTimingsGenieKeyRef.current) {
        prevTimingsGenieKeyRef.current = timingsGenieKey;
      }

      if (launchedByGenie) {
        setTimingsWarpPhase('open');
        slideAnim.setValue(targetIdx);
        return;
      }
      if (activeTab !== 'timings') {
        setTimingsWarpPhase('idle');
      }

      if (reducedMotion) {
        slideAnim.setValue(targetIdx);
        return;
      }
      Animated.spring(slideAnim, {
        toValue: targetIdx,
        stiffness: fromSwipe ? 225 : 210,
        damping: fromSwipe ? 24 : 25,
        mass: 0.9,
        overshootClamping: false,
        restDisplacementThreshold: 0.002,
        restSpeedThreshold: 0.002,
        useNativeDriver: true,
      }).start();
    }, [activeTab, reducedMotion, slideAnim, timingsGenieKey]);

    const pagerPan = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gs) => {
          if (isTabSwipeLocked()) return false;
          return Math.abs(gs.dx) > 16 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.65;
        },
        onPanResponderTerminationRequest: (_, gs) => Math.abs(gs.dy) > Math.abs(gs.dx),
        onPanResponderGrant: () => {
          dragStartIndexRef.current = activeIndexRef.current;
          // Eagerly ensure immediate neighbor tabs mount if user swipes before idle pre-warm finishes
          const baseIdx = activeIndexRef.current;
          const prevKey = TAB_KEYS[Math.max(0, baseIdx - 1)];
          const nextKey = TAB_KEYS[Math.min(TAB_KEYS.length - 1, baseIdx + 1)];
          setMountedTabs((prev) =>
            prev[prevKey] && prev[nextKey] ? prev : { ...prev, [prevKey]: true, [nextKey]: true }
          );
          slideAnim.stopAnimation((val) => {
            dragStartIndexRef.current = Number.isFinite(val) ? val : activeIndexRef.current;
          });
        },
        onPanResponderMove: (_, gs) => {
          const w = Math.max(1, winWRef.current);
          let nextPos = dragStartIndexRef.current - gs.dx / w;
          if (nextPos < 0) nextPos *= 0.22;
          else if (nextPos > TAB_KEYS.length - 1) {
            nextPos = TAB_KEYS.length - 1 + (nextPos - (TAB_KEYS.length - 1)) * 0.22;
          }
          slideAnim.setValue(nextPos);
        },
        onPanResponderRelease: (_, gs) => {
          const w = Math.max(1, winWRef.current);
          const base = activeIndexRef.current;
          let target = base;
          if (gs.dx < -w * 0.22 || gs.vx < -0.35) {
            target = Math.min(TAB_KEYS.length - 1, base + 1);
          } else if (gs.dx > w * 0.22 || gs.vx > 0.35) {
            target = Math.max(0, base - 1);
          }
          if (target !== base) {
            swipedThisTurnRef.current = true;
            HapticManager.selection();
            setActiveTabRef.current(TAB_KEYS[target]);
          } else {
            Animated.spring(slideAnim, {
              toValue: base,
              stiffness: 230,
              damping: 24,
              mass: 0.9,
              restDisplacementThreshold: 0.002,
              restSpeedThreshold: 0.002,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(slideAnim, {
            toValue: activeIndexRef.current,
            stiffness: 230,
            damping: 24,
            mass: 0.9,
            restDisplacementThreshold: 0.002,
            restSpeedThreshold: 0.002,
            useNativeDriver: true,
          }).start();
        },
      })
    ).current;

    const renderTabLayer = (tabKey: TabKey, content: React.ReactNode) => {
      const idx = TAB_ORDER[tabKey];
      const isActive = activeTab === tabKey;
      const isMounted = mountedTabs[tabKey];
      const translateX = slideAnim.interpolate({
        inputRange: [idx - 1, idx, idx + 1],
        outputRange: [safeWinW, 0, -safeWinW],
      });
      const opacity = slideAnim.interpolate({
        inputRange: [idx - 1, idx - 0.995, idx - 0.65, idx, idx + 0.65, idx + 0.995, idx + 1],
        outputRange: [0, 0.35, 0.96, 1, 0.96, 0.35, 0],
        extrapolate: 'clamp',
      });

      return (
        <Animated.View
          key={tabKey}
          collapsable={false}
          pointerEvents={isActive ? 'auto' : 'none'}
          importantForAccessibility={isActive ? 'auto' : 'no-hide-descendants'}
          style={[
            StyleSheet.absoluteFill,
            {
              opacity,
              zIndex: isActive ? 2 : 1,
              transform: [{ translateX }],
            },
          ]}
        >
          {isMounted ? (
            content
          ) : (
            <View style={{ padding: 16, gap: 12 }}>
              <SkeletonLoader theme={theme} height={84} radius={22} />
              <SkeletonLoader theme={theme} height={150} radius={22} />
              <SkeletonLoader theme={theme} height={68} radius={18} />
            </View>
          )}
        </Animated.View>
      );
    };

    return (
      <View style={styles.pagerViewport} {...pagerPan.panHandlers}>
        {renderTabLayer('prayers', <PrayersScreen />)}
        {renderTabLayer(
          'timings',
          <GenieWarpContainer
            warpPhase={timingsWarpPhase}
            warpKey={timingsGenieKey}
            origin={timingsGenieOrigin}
            style={{ flex: 1 }}
            onWarpComplete={(phase) => {
              if (phase === 'open') setTimingsWarpPhase('idle');
            }}
          >
            <TimingsScreen onOpenSubModal={onOpenSubModal} />
          </GenieWarpContainer>
        )}
        {renderTabLayer('ranks', <RanksScreen />)}
        {renderTabLayer('account', <AccountScreen onOpenSubModal={onOpenSubModal} />)}
      </View>
    );
  }
);

const NoorFlowAppShell: React.FC = React.memo(() => {
  const {
    pledgeAccepted,
    acceptPledge,
    authChecked,
    googleUser,
    isGuest,
    hasOnboarded,
    isHydrated,
    theme,
    isDark,
    setActiveTab,
    setChatModalOpen,
    isAdmin,
    myModeration,
    isUpdateRequired,
    dismissMyWarning,
  } = useNoorFlow();
  const { activeBroadcast, dismissBroadcast } = useNoorFlowAlerts();
  const [accountSubModal, setAccountSubModal] = useState<AccountSubModalKey>(null);
  const [splashDone, setSplashDone] = useState(false);
  const backdropBlurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const contentBlurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const screenBlurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const meshScrollY = useRef(new Animated.Value(0)).current;
  const fullyDrawnSentRef = useRef(false);

  useEffect(() => {
    if (splashDone && isHydrated && authChecked && !fullyDrawnSentRef.current) {
      fullyDrawnSentRef.current = true;
      requestAnimationFrame(() => {
        HapticManager.markFullyDrawn();
      });
    }
  }, [authChecked, isHydrated, splashDone]);

  if (!splashDone) {
    return (
      <View style={[styles.safe, { backgroundColor: '#334155' }]}>
        <StatusBar barStyle="light-content" />
        <StartupSplash
          readyToExit={isHydrated && authChecked}
          onFinish={() => setSplashDone(true)}
        />
      </View>
    );
  }

  if (!isHydrated || !authChecked) {
    return (
      <View style={[styles.loader, { backgroundColor: isDark ? '#0D131F' : '#FFF5F8' }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (isUpdateRequired) {
    return (
      <SafeAreaView
        style={[styles.safe, { backgroundColor: isDark ? '#0D131F' : '#FFF5F8' }]}
        edges={['top', 'bottom']}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <ForceUpdateScreen />
      </SafeAreaView>
    );
  }

  if (!pledgeAccepted) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: isDark ? '#0D131F' : '#FFF5F8' }]} edges={['top']}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <HonestyPledgeScreen onAccept={acceptPledge} />
      </SafeAreaView>
    );
  }

  if (!googleUser && !(canUseOfflinePreview && isGuest)) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: isDark ? '#0D131F' : '#FFF5F8' }]} edges={['top']}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <GoogleSignInScreen />
      </SafeAreaView>
    );
  }

  if (!hasOnboarded) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: isDark ? '#0D131F' : '#FFF5F8' }]} edges={['top']}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <OnboardingScreen />
      </SafeAreaView>
    );
  }

  if (myModeration.isBlockedFromApp && !isAdmin) {
    return (
      <SafeAreaView
        style={[styles.safe, { backgroundColor: isDark ? '#0D131F' : '#FFF5F8' }]}
        edges={['top', 'bottom']}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <BlockedAccountScreen />
      </SafeAreaView>
    );
  }

  return (
    <GlassBlurProvider
      backdropRef={backdropBlurTargetRef}
      contentRef={screenBlurTargetRef}
      scrollY={meshScrollY}
    >
      <View style={styles.safe}>
        <BlurTargetView ref={screenBlurTargetRef} style={styles.safe}>
          <SafeAreaView style={[styles.safe, { backgroundColor: theme.headerBg }]} edges={['top']}>
            <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
            <LinearGradient colors={theme.bgGradient} style={styles.gradient}>
              <BlurTargetView ref={contentBlurTargetRef} style={styles.gradient}>
                <BlurTargetView
                  ref={backdropBlurTargetRef}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                >
                  <AmbientAuraBackdrop isDark={isDark} />
                </BlurTargetView>
                <HeaderBar />
                {activeBroadcast ? (
                  <View style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 2 }}>
                    <LiquidGlassCard
                      theme={theme}
                      level="G1"
                      tint="mint"
                      radius={16}
                      onPress={() => {
                        if (activeBroadcast.target === 'community') {
                          setChatModalOpen(true);
                        } else if (
                          activeBroadcast.target === 'prayers' ||
                          activeBroadcast.target === 'timings' ||
                          activeBroadcast.target === 'ranks' ||
                          activeBroadcast.target === 'account'
                        ) {
                          setActiveTab(activeBroadcast.target);
                        }
                      }}
                      contentStyle={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                      }}
                    >
                      <View
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 15,
                          backgroundColor: theme.emeraldTint,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name="megaphone-outline" size={16} color={theme.emeraldDeep} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: '800',
                            color: theme.textPrimary,
                          }}
                          numberOfLines={1}
                        >
                          {activeBroadcast.title}
                        </Text>
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '600',
                            color: theme.textSecondary,
                            lineHeight: 15,
                          }}
                          numberOfLines={3}
                        >
                          {activeBroadcast.detail}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => dismissBroadcast(activeBroadcast.id)}
                        hitSlop={8}
                        accessibilityLabel="Dismiss broadcast"
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 13,
                          backgroundColor: theme.surfaceOpaque,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name="close" size={14} color={theme.textSecondary} />
                      </TouchableOpacity>
                    </LiquidGlassCard>
                  </View>
                ) : null}
                {myModeration.lastWarning ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingHorizontal: 14,
                      paddingVertical: 7,
                      backgroundColor: theme.amberLight,
                      borderBottomWidth: 1,
                      borderBottomColor: theme.amberBorder,
                    }}
                  >
                    <Text
                      style={{ flex: 1, fontSize: 12, fontWeight: '700', color: theme.amber }}
                      numberOfLines={2}
                    >
                      ⚠️ Warning: {myModeration.lastWarning}
                    </Text>
                    <TouchableOpacity
                      onPress={() => void dismissMyWarning()}
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 8,
                        backgroundColor: theme.surfaceOpaque,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text }}>OK</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
                <TabPager onOpenSubModal={setAccountSubModal} onSelectTab={setActiveTab} />
              </BlurTargetView>
              <LinearGradient
                pointerEvents="none"
                colors={
                  isDark
                    ? ['rgba(11, 16, 38, 0)', 'rgba(11, 16, 38, 0.88)']
                    : ['rgba(255, 245, 248, 0)', 'rgba(255, 245, 248, 0.92)']
                }
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={styles.navBottomFade}
              />
              <BottomNav blurTarget={contentBlurTargetRef} />
            </LinearGradient>
          </SafeAreaView>
        </BlurTargetView>
        <AccountSubModals
          activeModal={accountSubModal}
          onClose={() => setAccountSubModal(null)}
        />
        <GlassOverlayOutlet />
        <ChallengesModal />
        <RankingSystemModal />
        <TasbihModal />
        <PrayerCheckInModal />
        <AlertsPopover />
        <CommunityChatModal />
      </View>
    </GlassBlurProvider>
  );
});

export default function App() {
  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <NoorFlowProvider>
          <NoorFlowAppShell />
        </NoorFlowProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  gradient: { flex: 1 },
  pagerViewport: { flex: 1, overflow: 'hidden', position: 'relative' },
  navBottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 98,
  },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
