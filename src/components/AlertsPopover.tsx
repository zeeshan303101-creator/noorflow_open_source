import React, { useEffect, useRef } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNoorFlow, useNoorFlowAlerts, useNoorFlowOverlays } from '../context/NoorFlowContext';
import { useGlassOverlayBlurTarget } from '../context/GlassBlurContext';
import { GLASS_LEVELS, isLegacyAndroidBlurFallback } from '../theme/theme';

function formatAgo(ts: number): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const AlertsPopoverInner: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const overlayBlurTarget = useGlassOverlayBlurTarget();
  const {
    theme,
    setAlertsOpen,
    setActiveTab,
    setChatModalOpen,
  } = useNoorFlow();
  const { alerts, unreadAlertCount, markAllAlertsRead } = useNoorFlowAlerts();

  const backdropOpacity = useRef(new Animated.Value(0.6)).current;
  const cardScale = useRef(new Animated.Value(0.96)).current;
  const cardSlideY = useRef(new Animated.Value(-8)).current;
  const markAllReadRef = useRef(markAllAlertsRead);
  markAllReadRef.current = markAllAlertsRead;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 115,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardScale, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(cardSlideY, {
        toValue: 0,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, cardScale, cardSlideY]);

  useEffect(() => {
    if (unreadAlertCount <= 0) return;
    // Defer marking alerts read until popover entrance animation settles cleanly
    const timer = setTimeout(() => {
      markAllReadRef.current();
    }, 300);
    return () => clearTimeout(timer);
  }, [unreadAlertCount]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setAlertsOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [setAlertsOpen]);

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
      <Pressable
        style={[styles.backdrop, { backgroundColor: theme.sheetScrim, paddingTop: Math.max(insets.top, 14) + 52 }]}
        onPress={() => setAlertsOpen(false)}
      >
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
              transform: [{ translateY: cardSlideY }, { scale: cardScale }],
            },
          ]}
          onStartShouldSetResponder={() => true}
        >
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]}>Live Updates & Alerts</Text>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                New members, masjid updates & community chats
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.allReadBtn, { backgroundColor: theme.primaryLight }]}
              onPress={markAllAlertsRead}
              delayPressIn={0}
              hitSlop={8}
            >
              <Text style={[styles.allReadText, { color: theme.primaryDark }]}>All Read</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }} showsVerticalScrollIndicator={false}>
            {alerts.length === 0 ? (
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.textMuted, textAlign: 'center', padding: 16 }}>
                No new alerts yet.
              </Text>
            ) : (
              alerts.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  style={[
                    styles.alertItem,
                    {
                      backgroundColor: a.read ? theme.surfaceSoft : theme.primaryLight,
                      borderColor: a.read ? theme.border : theme.borderStrong,
                    },
                  ]}
                  delayPressIn={0}
                  activeOpacity={0.75}
                  onPress={() => {
                    setAlertsOpen(false);
                    if (a.type === 'chat' || a.target === 'community') {
                      setChatModalOpen(true);
                    } else if (a.target === 'timings' || a.target === 'ranks' || a.target === 'account') {
                      setActiveTab(a.target);
                    }
                  }}
                >
                  <View style={[styles.iconCircle, { backgroundColor: theme.surface }]}>
                    <Ionicons
                      name={
                        a.actorId === 'noorflow-admin' || a.id.startsWith('admin_notif_')
                          ? 'megaphone-outline'
                          : a.type === 'chat'
                          ? 'chatbubble-outline'
                          : a.type === 'proof'
                          ? 'camera-outline'
                          : a.type === 'masjid'
                          ? a.masjidAction === 'removed'
                            ? 'trash-outline'
                            : 'business-outline'
                          : 'person-add-outline'
                      }
                      size={16}
                      color={
                        a.type === 'proof'
                          ? theme.primary
                          : a.type === 'masjid'
                          ? a.masjidAction === 'removed'
                            ? theme.danger
                            : theme.primary
                          : theme.purple
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.itemTop}>
                      <Text style={[styles.itemTitle, { color: theme.text }]} numberOfLines={1}>
                        {a.title}
                      </Text>
                      <Text style={[styles.timeAgo, { color: theme.textMuted }]}>
                        {formatAgo(a.createdAt)}
                      </Text>
                    </View>
                    <Text style={[styles.itemBody, { color: theme.textMuted }]} numberOfLines={2}>
                      {a.detail}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
});

export const AlertsPopover: React.FC = React.memo(() => {
  const { alertsOpen } = useNoorFlowOverlays();
  if (!alertsOpen) return null;
  return <AlertsPopoverInner />;
});

const styles = StyleSheet.create({
  rootOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 98,
    elevation: 24,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(36, 25, 27, 0.34)',
    paddingHorizontal: 14,
    alignItems: 'flex-end',
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 0,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
  title: { fontSize: 15.5, fontWeight: '800' },
  subtitle: { fontSize: 11.5, fontWeight: '700' },
  allReadBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  allReadText: { fontSize: 11, fontWeight: '800' },
  alertItem: { flexDirection: 'row', alignItems: 'flex-start', padding: 10, borderRadius: 14, borderWidth: 1, gap: 10 },
  iconCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  itemTitle: { fontSize: 12.5, fontWeight: '800', flex: 1 },
  timeAgo: { fontSize: 10.5, fontWeight: '700' },
  itemBody: { fontSize: 11.5, fontWeight: '600', marginTop: 2, lineHeight: 16 },
});
