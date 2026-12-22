import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Easing,
  Linking,
  PanResponder,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { HapticManager } from '../utils/haptics';
import { getGlassSurfaceStyle, LiquidGlassCard } from '../components/LiquidGlassCard';
import { GLASS_LEVELS } from '../theme/theme';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGrad, Polygon, Stop, Text as SvgText } from 'react-native-svg';
import { useNoorFlow } from '../context/NoorFlowContext';
import { useGlassScrollY } from '../context/GlassBlurContext';
import {
  resolveGpsCityLabel,
  searchWorldwideLocations,
  withTimeout,
} from '../utils/gpsHelper';
import { tr } from '../data/i18n';
import { lockTabSwipe, unlockTabSwipe } from '../utils/tabSwipeLock';
import {
  calculateQibla,
  CITIES,
  CityPreset,
  formatHeaderDateLine,
  formatTime12h,
  getPrayerDisplayLabel,
  getPrayerSlot,
  getUpcomingPrayer,
  PRAYER_ORDER,
} from '../utils/prayerTimes';
import { sendTestJamaatReminder } from '../utils/notifications';
import {
  getActivePrayerSilenceWindow,
  getPrayerSilenceStatus,
  openDndPolicySettings,
  restoreRingerNow,
  syncAutoPrayerSilence,
} from '../utils/prayerSilence';
import { AccountSubModalKey } from '../components/AccountSubModals';

interface TimingsScreenProps {
  onOpenSubModal: (key: AccountSubModalKey) => void;
}

export const TimingsScreen: React.FC<TimingsScreenProps> = React.memo(({ onOpenSubModal }) => {
  const insets = useSafeAreaInsets();
  const scrollY = useGlassScrollY();
  const { theme, now, masjids, activeMasjid, profile, updateProfile } = useNoorFlow();
  const lang = profile.language;

  const [compassActive, setCompassActive] = useState(false);
  const [phoneHeading, setPhoneHeading] = useState(0);
  const [isQiblaAligned, setIsQiblaAligned] = useState(false);
  const [sliderW, setSliderW] = useState(260);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [dndAccessGranted, setDndAccessGranted] = useState(true);
  const [silencedByApp, setSilencedByApp] = useState(false);

  const refreshDndStatus = async () => {
    const status = await getPrayerSilenceStatus();
    setDndAccessGranted(status.hasDndAccess);
    setSilencedByApp(status.silencedByApp);
    return status;
  };

  useEffect(() => {
    refreshDndStatus();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshDndStatus();
      }
    });
    return () => sub.remove();
  }, []);

  const activeSilenceWindow = useMemo(
    () => (profile.autoSilentDuringPrayer ? getActivePrayerSilenceWindow(activeMasjid, now) : null),
    [activeMasjid, now, profile.autoSilentDuringPrayer]
  );

  const handleToggleAutoSilent = async (enabled: boolean) => {
    updateProfile({ autoSilentDuringPrayer: enabled });
    if (!enabled) {
      await syncAutoPrayerSilence(activeMasjid, false);
      await refreshDndStatus();
      return;
    }
    const status = await refreshDndStatus();
    if (!status.hasDndAccess) {
      Alert.alert(
        'Allow Do Not Disturb Access',
        'To automatically put your phone in Silent mode 3 minutes before Jamaat and restore sound 15 minutes after Jamaat, please allow Do Not Disturb access for NoorFlow.',
        [
          { text: 'Not Now', style: 'cancel' },
          {
            text: 'Open Settings',
            onPress: () => {
              openDndPolicySettings().catch(() => {});
            },
          },
        ]
      );
      return;
    }
    await syncAutoPrayerSilence(activeMasjid, true);
    await refreshDndStatus();
  };
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [remoteCities, setRemoteCities] = useState<CityPreset[]>([]);
  const [searchingCities, setSearchingCities] = useState(false);
  const gpsNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!cityPickerOpen) {
      setRemoteCities([]);
      setSearchingCities(false);
      return;
    }
    const q = cityQuery.trim();
    if (q.length < 2) {
      setRemoteCities([]);
      setSearchingCities(false);
      return;
    }
    let cancelled = false;
    setSearchingCities(true);
    const timer = setTimeout(() => {
      void searchWorldwideLocations(q)
        .then((res) => {
          if (!cancelled) setRemoteCities(res);
        })
        .finally(() => {
          if (!cancelled) setSearchingCities(false);
        });
    }, 380);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cityPickerOpen, cityQuery]);

  const matchingCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    const localMatches = q
      ? CITIES.filter((c) => c.name.toLowerCase().includes(q))
      : CITIES;
    if (!q || remoteCities.length === 0) return localMatches;
    const seen = new Set(localMatches.map((c) => c.name.toLowerCase()));
    const combined = [...localMatches];
    for (const r of remoteCities) {
      if (!seen.has(r.name.toLowerCase())) {
        seen.add(r.name.toLowerCase());
        combined.push(r);
      }
    }
    return combined;
  }, [cityQuery, remoteCities]);

  useEffect(() => {
    return () => {
      if (gpsNoticeTimerRef.current) clearTimeout(gpsNoticeTimerRef.current);
    };
  }, []);

  const qibla = calculateQibla(profile.lat, profile.lng);
  const upcoming = getUpcomingPrayer(activeMasjid, now);

  // GPU-accelerated smooth native compass transforms + low-pass circular filter
  const dialRotateAnim = useRef(new Animated.Value(0)).current;
  const needleRotateAnim = useRef(new Animated.Value(qibla.bearingDeg)).current;
  const dialAngleRef = useRef(0);
  const needleAngleRef = useRef(qibla.bearingDeg);
  const smoothVecRef = useRef<{ x: number; y: number } | null>(null);
  const lastSmoothDegRef = useRef(0);
  const lastUiSyncMsRef = useRef(0);
  const lastUiDegRef = useRef(-1);
  const qiblaBearingRef = useRef(qibla.bearingDeg);
  qiblaBearingRef.current = qibla.bearingDeg;

  const shortestDelta = (from: number, to: number): number => {
    return ((((to - from) % 360) + 540) % 360) - 180;
  };

  const applyHeadingTarget = (rawDeg: number, immediate: boolean) => {
    const rad = (rawDeg * Math.PI) / 180;
    const cx = Math.cos(rad);
    const cy = Math.sin(rad);

    let smoothDeg = rawDeg;
    if (immediate || !smoothVecRef.current) {
      smoothVecRef.current = { x: cx, y: cy };
      smoothDeg = ((rawDeg % 360) + 360) % 360;
    } else {
      const alpha = 0.24;
      const nx = smoothVecRef.current.x + alpha * (cx - smoothVecRef.current.x);
      const ny = smoothVecRef.current.y + alpha * (cy - smoothVecRef.current.y);
      smoothVecRef.current = { x: nx, y: ny };
      smoothDeg = ((Math.atan2(ny, nx) * 180) / Math.PI + 360) % 360;
    }

    lastSmoothDegRef.current = smoothDeg;

    const targetDial = -smoothDeg;
    const targetNeedle = (qiblaBearingRef.current - smoothDeg + 360) % 360;
    dialAngleRef.current += shortestDelta(dialAngleRef.current, targetDial);
    needleAngleRef.current += shortestDelta(needleAngleRef.current, targetNeedle);

    if (immediate) {
      dialRotateAnim.setValue(dialAngleRef.current);
      needleRotateAnim.setValue(needleAngleRef.current);
    } else {
      Animated.parallel([
        Animated.timing(dialRotateAnim, {
          toValue: dialAngleRef.current,
          duration: 85,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(needleRotateAnim, {
          toValue: needleAngleRef.current,
          duration: 85,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();
    }

    const absRel = Math.abs(shortestDelta(smoothDeg, qiblaBearingRef.current));
    const alignedNow = absRel <= 8;
    setIsQiblaAligned((prev) => (prev === alignedNow ? prev : alignedNow));

    const rounded = Math.round(smoothDeg) % 360;
    const nowTs = Date.now();
    if (
      immediate ||
      (nowTs - lastUiSyncMsRef.current >= 120 && Math.abs(shortestDelta(lastUiDegRef.current, rounded)) >= 2)
    ) {
      lastUiSyncMsRef.current = nowTs;
      lastUiDegRef.current = rounded;
      setPhoneHeading(rounded);
    }
  };

  useEffect(() => {
    applyHeadingTarget(lastSmoothDegRef.current, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qibla.bearingDeg]);

  useEffect(() => {
    if (!compassActive) return;
    let sub: Location.LocationSubscription | null = null;
    let mounted = true;
    smoothVecRef.current = null;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Compass / Location', 'Allow location permission so the live compass calibrates heading.');
          if (mounted) setCompassActive(false);
          return;
        }
        try {
          const initialH = await Location.getHeadingAsync();
          if (mounted && initialH) {
            const initDeg = initialH.trueHeading >= 0 ? initialH.trueHeading : initialH.magHeading;
            if (Number.isFinite(initDeg)) applyHeadingTarget(initDeg, true);
          }
        } catch {
          // Wait for first watchHeadingAsync event
        }
        sub = await Location.watchHeadingAsync((h) => {
          if (!mounted) return;
          const deg = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
          if (Number.isFinite(deg)) {
            applyHeadingTarget(deg, false);
          }
        });
      } catch {
        Alert.alert('Compass unavailable', 'Use the Manual Phone Heading slider below.');
        if (mounted) setCompassActive(false);
      }
    })();
    return () => {
      mounted = false;
      sub?.remove();
    };
  }, [compassActive]);

  const sliderWRef = useRef(260);
  const sliderTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const updateSliderHeading = (x: number) => {
    setCompassActive(false);
    const ratio = Math.max(0, Math.min(1, x / Math.max(1, sliderWRef.current)));
    applyHeadingTarget(Math.round(ratio * 359), true);
  };

  const dialRotateInterp = dialRotateAnim.interpolate({
    inputRange: [-36000, 36000],
    outputRange: ['-36000deg', '36000deg'],
  });
  const needleRotateInterp = needleRotateAnim.interpolate({
    inputRange: [-36000, 36000],
    outputRange: ['-36000deg', '36000deg'],
  });

  const sliderPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 6 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.35,
      onPanResponderTerminationRequest: (_, gs) =>
        Math.abs(gs.dy) > Math.abs(gs.dx),
      onPanResponderGrant: (e) => {
        lockTabSwipe(900);
        updateSliderHeading(e.nativeEvent.locationX);
      },
      onPanResponderMove: (e) => updateSliderHeading(e.nativeEvent.locationX),
      onPanResponderRelease: () => unlockTabSwipe(),
      onPanResponderTerminate: () => unlockTabSwipe(),
    })
  ).current;

  const showGpsBanner = (msg: string) => {
    setGpsNotice(msg);
    if (gpsNoticeTimerRef.current) clearTimeout(gpsNoticeTimerRef.current);
    gpsNoticeTimerRef.current = setTimeout(() => setGpsNotice(null), 3500);
  };

  const handleUseGps = async () => {
    if (gpsLoading) return;
    setGpsLoading(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        if (!perm.canAskAgain) {
          Alert.alert(
            'Location Permission Blocked',
            'Please allow Location access in App Settings for live GPS Qibla.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
            ]
          );
        } else {
          Alert.alert('Location Permission', 'Please allow location access to detect your GPS Qibla direction.');
        }
        return;
      }

      const servicesOn = await Location.hasServicesEnabledAsync().catch(() => true);
      let loc: Location.LocationObject | null = null;

      if (servicesOn) {
        try {
          loc = await withTimeout(
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
            6500
          );
        } catch {
          loc = null;
        }
      }

      if (!loc) {
        loc = await Location.getLastKnownPositionAsync({ maxAge: 3_600_000 }).catch(() => null);
      }

      if (!loc && servicesOn) {
        try {
          loc = await withTimeout(
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
            4500
          );
        } catch {
          loc = null;
        }
      }

      if (!loc) {
        if (!servicesOn) {
          Alert.alert(
            'Location Services Off',
            'Turn on Location (GPS) on your phone and tap Use GPS again, or pick a city below.'
          );
        } else {
          Alert.alert(
            'GPS Signal Weak',
            'Could not lock GPS indoors right now. Step near a window or choose a city below.'
          );
        }
        return;
      }

      const { latitude, longitude } = loc.coords;

      // Reverse geocoding can fail offline or on some Android ROMs; never fail GPS update because of it
      let place = null;
      try {
        const res = await withTimeout(
          Location.reverseGeocodeAsync({ latitude, longitude }),
          3500
        );
        place = res?.[0] ?? null;
      } catch {
        place = null;
      }

      const cityLabel = resolveGpsCityLabel(latitude, longitude, place);
      const updatedQibla = calculateQibla(latitude, longitude);
      await updateProfile({
        lat: latitude,
        lng: longitude,
        cityName: cityLabel,
      });

      HapticManager.success();
      showGpsBanner(`✓ GPS updated: ${cityLabel} (${updatedQibla.bearingDeg}° ${updatedQibla.cardinal})`);
    } catch {
      Alert.alert('GPS Error', 'Could not read current location. You can select a city below.');
    } finally {
      setGpsLoading(false);
    }
  };

  const handleSendTestReminder = async () => {
    const ok = await sendTestJamaatReminder(activeMasjid.name);
    if (!ok) {
      Alert.alert('Notifications', 'Enable notification permissions on your device to receive Jamaat alerts.');
    }
  };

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
      <Text style={[styles.pageTitle, { color: theme.text }]}>{tr(lang, 'prayerTimings')}</Text>
      <Text style={[styles.pageSub, { color: theme.textSecondary, fontVariant: ['tabular-nums'] }]}>
        {formatHeaderDateLine(now)}
      </Text>

      {/* Upcoming Prayer Hero — Terracotta Eyebrow + Warm Tangerine Countdown Ring */}
      <LiquidGlassCard
        theme={theme}
        level="G2"
        variant="warmPearl"
        radius={20}
        contentStyle={styles.upcomingCard}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 12, fontWeight: '600', letterSpacing: 0.4, color: theme.goldText }}>
            {tr(lang, 'upcomingPrayer').toUpperCase()}
          </Text>
          <Text style={[styles.upcomingName, { color: theme.text }]}>{upcoming.label}</Text>
          <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textSecondary, fontVariant: ['tabular-nums'] }}>
            Azaan {formatTime12h(upcoming.azaan)} · Jamaat {formatTime12h(upcoming.jamaat)}
          </Text>
        </View>
        {(() => {
          const [jH, jM] = upcoming.jamaat.split(':').map((n) => Number(n) || 0);
          const nowMin = now.getHours() * 60 + now.getMinutes();
          let jamaatMin = jH * 60 + jM;
          if (jamaatMin <= nowMin) jamaatMin += 24 * 60;
          const remainingMin = Math.max(0, jamaatMin - nowMin);
          const progress = Math.max(0.08, Math.min(0.96, 1 - remainingMin / 360));
          const r = 34;
          const circ = 2 * Math.PI * r;
          const dashOffset = circ * (1 - progress);
          return (
            <View style={styles.heroCountdownWrap}>
              <Svg width={80} height={80} viewBox="0 0 80 80" style={StyleSheet.absoluteFill}>
                <Circle
                  cx="40"
                  cy="40"
                  r={r}
                  stroke={theme.isDark ? 'rgba(255, 255, 255, 0.14)' : theme.mutedChampagne}
                  strokeWidth={6}
                  fill="none"
                />
                <Circle
                  cx="40"
                  cy="40"
                  r={r}
                  stroke={theme.isDark ? theme.warmTangerine : theme.primary}
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeDasharray={`${circ} ${circ}`}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 40 40)"
                  fill="none"
                />
              </Svg>
              <Text style={{ fontSize: 11, fontWeight: '600', color: theme.isDark ? theme.textSecondary : theme.goldText }}>
                IN
              </Text>
              <Text
                style={[styles.remainingText, { color: theme.textPrimary, fontVariant: ['tabular-nums'] }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {upcoming.remainingLabel}
              </Text>
            </View>
          );
        })()}
      </LiquidGlassCard>

      {/* Mosque Notice Board */}
      <LiquidGlassCard theme={theme} variant="warmPearl" radius={20} contentStyle={{ padding: 18 }}>
        <View style={styles.boardTop}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textSecondary }}>
                {tr(lang, 'mosqueNoticeBoard')}
              </Text>
              <View style={[styles.activeBadge, getGlassSurfaceStyle(theme, 'clear'), { borderWidth: 1 }]}>
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.isDark ? theme.inkPrimary : theme.primary }}>Active</Text>
              </View>
            </View>
            <Text style={[styles.masjidTitle, { color: theme.text }]}>{activeMasjid.name}</Text>
            <Text style={{ fontSize: 12, fontWeight: '400', color: theme.textSecondary, marginTop: 2 }} numberOfLines={2}>
              {[activeMasjid.streetMark, activeMasjid.city, activeMasjid.state, activeMasjid.country]
                .filter(Boolean)
                .join(', ') || 'Daily Azaan & Jamaat congregation schedule'}
            </Text>
            {activeMasjid.scheduleDate ? (
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.goldText, marginTop: 3 }}>
                Schedule Date: {activeMasjid.scheduleDate}
              </Text>
            ) : null}
          </View>

          <View style={[styles.masjidCircleTile, getGlassSurfaceStyle(theme, 'neuTile')]}>
            <Ionicons name="business-outline" size={20} color={theme.isDark ? theme.inkPrimary : theme.primary} />
          </View>
        </View>

        {/* Horizontal Masjid Actions Row */}
        <View style={styles.boardActionsRow}>
          <TouchableOpacity
            style={[styles.masjidPillBtn, getGlassSurfaceStyle(theme, 'neuControl')]}
            onPress={() => onOpenSubModal('masjid')}
          >
            <Ionicons name="location-outline" size={15} color={theme.goldText} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: theme.text }}>
              {masjids.length} Masjids
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.masjidPillBtn, getGlassSurfaceStyle(theme, 'neuControl')]}
            onPress={() => onOpenSubModal('addMasjid')}
          >
            <Ionicons name="add" size={16} color={theme.isDark ? theme.inkPrimary : theme.primary} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: theme.text }}>Add Masjids</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.masjidPillBtn, getGlassSurfaceStyle(theme, 'neuControl')]}
            onPress={() => onOpenSubModal('editMasjid')}
          >
            <Ionicons name="create-outline" size={15} color={theme.textSecondary} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: theme.text }}>Edit Timings</Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.tableHeader,
            {
              borderBottomColor: theme.isDark ? theme.borderBottomEdge : 'rgba(221, 191, 197, 0.55)',
            },
          ]}
        >
          <Text style={[styles.th, { flex: 1.4, color: theme.textSecondary }]}>PRAYER</Text>
          <Text style={[styles.th, { flex: 1, textAlign: 'right', color: theme.textSecondary }]}>AZAAN</Text>
          <Text style={[styles.th, { flex: 1, textAlign: 'right', color: theme.textSecondary }]}>JAMAAT</Text>
        </View>

        {PRAYER_ORDER.map((p, idx) => {
          const slot = getPrayerSlot(activeMasjid, p, now);
          const disp = getPrayerDisplayLabel(p, now);
          const highlight = upcoming.prayer === p;
          const isLast = idx === PRAYER_ORDER.length - 1;
          return (
            <View
              key={p}
              style={[
                styles.tr,
                !highlight && !isLast && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.isDark ? theme.borderBottomEdge : 'rgba(221, 191, 197, 0.40)',
                },
                highlight && [
                  getGlassSurfaceStyle(theme, 'clear'),
                  {
                    borderWidth: 1,
                    borderRadius: 12,
                  },
                ],
              ]}
            >
              <Text
                style={[
                  styles.tdPrayer,
                  { flex: 1.4, color: highlight ? (theme.isDark ? theme.inkPrimary : theme.primary) : theme.text },
                ]}
              >
                {disp.label.replace(' (Zohar)', '')}{' '}
                <Text style={{ color: highlight ? (theme.isDark ? theme.inkPrimary : theme.primary) : theme.textSecondary, fontWeight: '500' }}>
                  {disp.arabic}
                </Text>
              </Text>
              <Text style={[styles.tdTime, { flex: 1, textAlign: 'right', color: theme.textSecondary }]}>
                {formatTime12h(slot.azaan)}
              </Text>
              <Text
                style={[
                  styles.tdTime,
                  {
                    flex: 1,
                    textAlign: 'right',
                    color: highlight ? (theme.isDark ? theme.inkPrimary : theme.primary) : theme.text,
                    fontWeight: '600',
                    fontSize: 14,
                  },
                ]}
              >
                {formatTime12h(slot.jamaat)}
              </Text>
            </View>
          );
        })}

        <View
          style={[
            styles.announceBox,
            getGlassSurfaceStyle(theme, 'peachTint'),
          ]}
        >
          <Ionicons name="megaphone-outline" size={18} color={theme.goldText} style={{ marginTop: 1 }} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: theme.goldText }}>Mosque Announcement</Text>
            <Text style={{ fontSize: 12.5, fontWeight: '400', color: theme.text, lineHeight: 17 }}>
              {activeMasjid.announcement}
              {activeMasjid.jummahJamaat
                ? ` · Jumu'ah Jamaat ${formatTime12h(activeMasjid.jummahJamaat)}`
                : ''}
            </Text>
          </View>
        </View>
      </LiquidGlassCard>

      {/* Jamaat Reminders */}
      <LiquidGlassCard theme={theme} variant="warmPearl" radius={20} contentStyle={{ padding: 18 }}>
        <View style={styles.reminderHeader}>
          <View style={[styles.bellCircle, getGlassSurfaceStyle(theme, 'neuTile')]}>
            <Ionicons name="notifications-outline" size={19} color={theme.isDark ? theme.inkPrimary : theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>{tr(lang, 'jamaatReminders')}</Text>
            <Text style={[styles.reminderSub, { color: theme.textSecondary }]}>
              Alert 10 minutes before Jamaat at {activeMasjid.name}.
            </Text>
          </View>
          <Switch
            value={profile.jamaatRemindersEnabled}
            onValueChange={(v) => updateProfile({ jamaatRemindersEnabled: v })}
            trackColor={{
              false: theme.isDark ? 'rgba(255, 255, 255, 0.16)' : '#F9E3E6',
              true: theme.isDark ? theme.inkPrimary : theme.primary,
            }}
            thumbColor="#FFFFFF"
            ios_backgroundColor={theme.isDark ? 'rgba(255, 255, 255, 0.16)' : '#F9E3E6'}
          />
        </View>
        <View
          style={{
            marginTop: 12,
            paddingTop: 12,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: theme.isDark ? theme.border : 'rgba(221, 191, 197, 0.55)',
            alignItems: 'flex-end',
          }}
        >
          <TouchableOpacity
            style={[styles.testBtnPill, getGlassSurfaceStyle(theme, 'neuControl')]}
            onPress={handleSendTestReminder}
          >
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.isDark ? theme.inkPrimary : theme.primary }}>
              {tr(lang, 'sendTestReminder')}
            </Text>
          </TouchableOpacity>
        </View>
      </LiquidGlassCard>

      {/* Auto Silent Mode (Jamaat - 3 min -> Jamaat + 15 min) */}
      <LiquidGlassCard theme={theme} variant="warmPearl" radius={20} contentStyle={{ padding: 18 }}>
        <View style={styles.reminderHeader}>
          <View style={[styles.bellCircle, getGlassSurfaceStyle(theme, 'neuTile')]}>
            <Ionicons name="volume-mute-outline" size={19} color={theme.textSecondary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Auto Silent Mode</Text>
            <Text style={[styles.reminderSub, { color: theme.textSecondary }]}>
              Silences phone 3 min before Jamaat and restores ringer 15 min after at {activeMasjid.name}.
            </Text>
          </View>
          <Switch
            value={Boolean(profile.autoSilentDuringPrayer)}
            onValueChange={handleToggleAutoSilent}
            trackColor={{
              false: theme.isDark ? 'rgba(255, 255, 255, 0.16)' : '#F9E3E6',
              true: theme.isDark ? theme.inkPrimary : theme.primary,
            }}
            thumbColor="#FFFFFF"
            ios_backgroundColor={theme.isDark ? 'rgba(255, 255, 255, 0.16)' : '#F9E3E6'}
          />
        </View>
        {Boolean(profile.autoSilentDuringPrayer) && !dndAccessGranted && (
          <TouchableOpacity
            style={[
              styles.testBtn,
              getGlassSurfaceStyle(theme, 'peachTint'),
              { marginTop: 10 },
            ]}
            onPress={() => openDndPolicySettings().catch(() => {})}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.goldText }}>
              Grant Do Not Disturb Permission
            </Text>
          </TouchableOpacity>
        )}
        {Boolean(profile.autoSilentDuringPrayer) && dndAccessGranted && (
          <View
            style={[
              styles.silentStatusBox,
              getGlassSurfaceStyle(theme, activeSilenceWindow ? 'peachTint' : 'emeraldTint'),
              { marginTop: 10 },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: activeSilenceWindow ? theme.goldText : theme.inkPrimary,
              }}
            >
              {activeSilenceWindow
                ? `Silent Window Active · ${activeSilenceWindow.prayer.toUpperCase()} (3m before – 15m after ${formatTime12h(activeSilenceWindow.jamaat)})`
                : `Armed for ${activeMasjid.name} (All 5 Prayers + Jummah)`}
            </Text>
            {(silencedByApp || activeSilenceWindow) && (
              <TouchableOpacity
                onPress={async () => {
                  await restoreRingerNow();
                  await refreshDndStatus();
                }}
                style={{ marginTop: 6 }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.inkPrimary, textDecorationLine: 'underline' }}>
                  Restore Ringer Sound Now
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </LiquidGlassCard>

      {/* Qibla Compass */}
      <LiquidGlassCard theme={theme} variant="warmPearl" radius={20} contentStyle={{ padding: 18 }}>
        <View style={styles.qiblaHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.bellCircle, getGlassSurfaceStyle(theme, 'neuTile')]}>
              <Ionicons name="compass-outline" size={20} color={theme.isDark ? theme.inkPrimary : theme.primary} />
            </View>
            <View>
              <Text style={[styles.cardTitle, { color: theme.text }]}>{tr(lang, 'qiblaCompass')}</Text>
              <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textSecondary }}>{profile.cityName}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[
              styles.gpsBtn,
              getGlassSurfaceStyle(theme, 'neuControl'),
              { opacity: gpsLoading ? 0.65 : 1 },
            ]}
            disabled={gpsLoading}
            onPress={handleUseGps}
          >
            <Ionicons name="locate-outline" size={15} color={theme.isDark ? theme.inkPrimary : theme.primary} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: theme.isDark ? theme.inkPrimary : theme.primary }}>
              {gpsLoading ? 'Locating...' : tr(lang, 'useGps')}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.qiblaBearingText, { color: theme.text, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
          Qibla is {qibla.bearingDeg}° {qibla.cardinal} · {qibla.distanceKm.toLocaleString()} km to Makkah
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.82}
          style={{
            fontSize: 12,
            fontWeight: '500',
            color: gpsNotice
              ? theme.inkPrimary
              : isQiblaAligned
              ? theme.success
              : theme.textSecondary,
            textAlign: 'center',
            marginTop: 2,
            marginBottom: 12,
          }}
        >
          {gpsNotice
            ? gpsNotice
            : isQiblaAligned
            ? '✓ Facing Qibla Direction'
            : `${compassActive ? 'Live Smooth Compass Sensor' : 'City Reference Mode · Tap Start Compass'}`}
        </Text>

        {/* Smooth 60fps GPU-Native Compass Dial */}
        <View style={{ alignItems: 'center', marginVertical: 4 }}>
          <View style={{ width: 176, height: 176, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={176} height={176} viewBox="0 0 176 176" style={StyleSheet.absoluteFill}>
              <Circle
                cx="88"
                cy="88"
                r="82"
                stroke={isQiblaAligned ? theme.success : theme.border}
                strokeWidth={isQiblaAligned ? '2.5' : '1.5'}
                fill={theme.isDark ? theme.surfaceSoft : 'rgba(255, 255, 255, 0.42)'}
              />
            </Svg>

            {/* Rotating Cardinal Ring */}
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { transform: [{ rotate: dialRotateInterp }] }]}
            >
              <Svg width={176} height={176} viewBox="0 0 176 176">
                <SvgText x="88" y="23" textAnchor="middle" fontSize="13" fontWeight="700" fill={theme.danger}>
                  N
                </SvgText>
                <SvgText x="155" y="92" textAnchor="middle" fontSize="12" fontWeight="600" fill={theme.textSecondary}>
                  E
                </SvgText>
                <SvgText x="88" y="160" textAnchor="middle" fontSize="12" fontWeight="600" fill={theme.textSecondary}>
                  S
                </SvgText>
                <SvgText x="21" y="92" textAnchor="middle" fontSize="12" fontWeight="700" fill={theme.isDark ? theme.inkPrimary : theme.primary}>
                  W
                </SvgText>
              </Svg>
            </Animated.View>

            {/* Rotating Qibla Needle (Stitch Rose Pearl #B83B66 pointer, #DDBFC5 tail, #8B4F83 pivot) */}
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { transform: [{ rotate: needleRotateInterp }] }]}
            >
              <Svg width={176} height={176} viewBox="0 0 176 176">
                <Polygon points="88,30 97,88 79,88" fill={theme.isDark ? theme.inkPrimary : theme.primary} />
                <Polygon points="88,142 93,88 83,88" fill={theme.outlineVariant} />
                <Circle cx="88" cy="88" r="7" fill={theme.isDark ? theme.warmTangerine : theme.purple} />
              </Svg>
            </Animated.View>
          </View>
        </View>

        <View style={styles.compassControls}>
          <TouchableOpacity
            style={[styles.citySelect, getGlassSurfaceStyle(theme, 'neuControl')]}
            onPress={() => setCityPickerOpen((o) => !o)}
          >
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.text }} numberOfLines={1}>
              {profile.cityName}
            </Text>
            <Ionicons name="chevron-down" size={16} color={theme.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.startCompassBtn,
              theme.isDark
                ? {
                    backgroundColor: compassActive ? theme.warmTangerine : theme.inkPrimary,
                    borderColor: compassActive ? theme.warmTangerine : theme.inkPrimary,
                  }
                : compassActive
                  ? { backgroundColor: theme.primary, borderColor: theme.primary }
                  : {
                      backgroundColor: 'rgba(255, 236, 239, 0.88)',
                      borderColor: 'rgba(184, 59, 102, 0.22)',
                    },
            ]}
            onPress={() => setCompassActive((a) => !a)}
          >
            <Ionicons
              name="navigate"
              size={15}
              color={theme.isDark ? (compassActive ? '#273246' : '#1E293B') : compassActive ? '#FFFFFF' : theme.primary}
            />
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '600',
                color: theme.isDark ? (compassActive ? '#273246' : '#1E293B') : compassActive ? '#FFFFFF' : theme.primary,
              }}
            >
              {compassActive ? 'Stop Compass' : tr(lang, 'startCompass')}
            </Text>
          </TouchableOpacity>
        </View>

        {cityPickerOpen && (
          <View style={[styles.cityDropdown, getGlassSurfaceStyle(theme, 'crystal')]}>
            <View
              style={[
                styles.citySearchWrap,
                getGlassSurfaceStyle(theme, 'clear'),
              ]}
            >
              <Ionicons name="globe-outline" size={15} color={theme.primary} />
              <TextInput
                style={[styles.citySearchInput, { color: theme.text }]}
                placeholder="Search any city or country worldwide..."
                placeholderTextColor={theme.textMuted}
                value={cityQuery}
                onChangeText={setCityQuery}
              />
              {searchingCities ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : cityQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setCityQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color={theme.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>

            <TouchableOpacity
              style={[
                styles.cityOption,
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  borderBottomWidth: 1,
                  borderBottomColor: theme.border,
                },
              ]}
              onPress={() => {
                setCityPickerOpen(false);
                void handleUseGps();
              }}
            >
              <Ionicons name="locate" size={15} color={theme.primary} />
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.primary }}>
                Auto-Detect Current GPS Location
              </Text>
            </TouchableOpacity>

            <ScrollView
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 230 }}
            >
              {matchingCities.length === 0 ? (
                <Text style={{ fontSize: 12.5, color: theme.textMuted, padding: 12, textAlign: 'center' }}>
                  {searchingCities
                    ? 'Searching worldwide cities...'
                    : 'No match found. Try another spelling or use GPS above.'}
                </Text>
              ) : (
                matchingCities.map((c) => (
                  <TouchableOpacity
                    key={`${c.name}-${c.lat.toFixed(2)}-${c.lng.toFixed(2)}`}
                    style={styles.cityOption}
                    onPress={() => {
                      updateProfile({ cityName: c.name, lat: c.lat, lng: c.lng });
                      setCityPickerOpen(false);
                      setCityQuery('');
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        color: theme.text,
                        fontWeight: c.name === profile.cityName ? '700' : '500',
                      }}
                    >
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        )}

        {/* Continuous Drag Manual Phone Heading Slider */}
        <View style={styles.headingRow}>
          <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.textMuted }}>Manual Phone Heading</Text>
          <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.text }}>
            {phoneHeading === 0 ? 'North Up (0°)' : `${phoneHeading}°`}
          </Text>
        </View>
        <View
          style={styles.sliderTouchArea}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 40) {
              sliderWRef.current = w;
              setSliderW(w);
            }
          }}
          onTouchStart={(e) => {
            lockTabSwipe(800);
            sliderTouchStartRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
          }}
          onTouchEnd={(e) => {
            unlockTabSwipe();
            const start = sliderTouchStartRef.current;
            sliderTouchStartRef.current = null;
            if (!start) return;
            const dx = Math.abs(e.nativeEvent.pageX - start.x);
            const dy = Math.abs(e.nativeEvent.pageY - start.y);
            if (dx < 6 && dy < 6) {
              updateSliderHeading(e.nativeEvent.locationX);
            }
          }}
          {...sliderPan.panHandlers}
        >
          <View
            pointerEvents="none"
            style={[
              styles.sliderTrack,
              {
                backgroundColor: theme.isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(221, 191, 197, 0.55)',
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: theme.isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.65)',
              },
            ]}
          >
            <View
              style={[
                styles.sliderFill,
                { width: `${(phoneHeading / 359) * 100}%`, backgroundColor: theme.emerald },
              ]}
            />
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.sliderThumb,
              {
                left: `${(phoneHeading / 359) * 100}%`,
                backgroundColor: theme.emerald,
              },
            ]}
          />
        </View>
      </LiquidGlassCard>
    </Animated.ScrollView>
  );
});

const styles = StyleSheet.create({
  scrollContent: { padding: 16, paddingBottom: 112, gap: 14 },
  pageTitle: { fontSize: 25, fontWeight: '700', letterSpacing: -0.3 },
  pageSub: { fontSize: 12, fontWeight: '400', marginTop: -8, marginBottom: 2 },
  upcomingCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
    gap: 14,
  },
  upcomingName: { fontSize: 23, fontWeight: '700', marginVertical: 2 },
  heroCountdownWrap: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  remainingText: { fontSize: 12.5, fontWeight: '600', textAlign: 'center' },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    shadowColor: GLASS_LEVELS.G1.shadowColor,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.09,
    shadowRadius: 22,
    elevation: 0,
  },
  boardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 12 },
  masjidCircleTile: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  boardActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  masjidPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  boardActionsCol: { alignItems: 'flex-end', gap: 6, flexShrink: 0 },
  activeBadge: { paddingHorizontal: 9, paddingVertical: 2.5, borderRadius: 999 },
  masjidTitle: { fontSize: 19, fontWeight: '700', marginTop: 4 },
  masjidBtn: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 10, borderWidth: 1, minWidth: 106, alignItems: 'center' },
  tableHeader: { flexDirection: 'row', paddingBottom: 8, borderBottomWidth: 1, marginBottom: 4, paddingHorizontal: 6 },
  th: { fontSize: 12, fontWeight: '600' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 8 },
  tdPrayer: { fontSize: 14, fontWeight: '600' },
  tdTime: { fontSize: 12.5, fontWeight: '500', fontVariant: ['tabular-nums'] },
  announceBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 12,
  },
  silentStatusBox: {
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  reminderHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  bellCircle: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cardTitle: { fontSize: 16, fontWeight: '600' },
  reminderSub: { fontSize: 12, fontWeight: '400', marginTop: 2, lineHeight: 16 },
  reminderBody: { fontSize: 12.5, fontWeight: '500', marginVertical: 10, lineHeight: 18 },
  testBtn: { height: 42, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  testBtnPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  qiblaHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  gpsBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  qiblaBearingText: { fontSize: 15.5, fontWeight: '600', textAlign: 'center' },
  compassControls: { flexDirection: 'row', gap: 10, marginTop: 12 },
  citySelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
  },
  startCompassBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
  },
  cityDropdown: { marginTop: 8, borderRadius: 12, borderWidth: 1, padding: 8, gap: 4 },
  citySearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    marginBottom: 4,
  },
  citySearchInput: {
    flex: 1,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '600',
  },
  cityOption: { paddingVertical: 8, paddingHorizontal: 10 },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, marginBottom: 4 },
  sliderTouchArea: { height: 32, justifyContent: 'center', position: 'relative' },
  sliderTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  sliderFill: { height: '100%', borderRadius: 3 },
  sliderThumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    marginLeft: -9,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    elevation: 3,
  },
});
