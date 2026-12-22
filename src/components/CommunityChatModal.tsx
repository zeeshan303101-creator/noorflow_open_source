import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  BackHandler,
  Easing,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { HapticManager } from '../utils/haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNoorFlow, useNoorFlowChat, useNoorFlowOverlays } from '../context/NoorFlowContext';
import { NoorTheme } from '../theme/theme';
import { compareChatMessages } from '../services/firebase';
import { safeJsonParse, safeJsonStringify } from '../utils/safeJson';
import { countOnlineMembers } from '../utils/communityMembers';
import { CHAT_RETENTION_DAYS } from '../utils/chatRetention';
import {
  ADMIN_WHATSAPP_CONTACTS,
  buildAdminWhatsAppAppUri,
  buildAdminWhatsAppUrl,
  formatModerationRemaining,
} from '../utils/moderation';
import {
  formatSeenTimestamp,
  getMessageSeenSummary,
  getUnseenIncomingChatIds,
} from '../utils/chatSeenBy';
import {
  cancelVoiceRecording,
  playVoiceDataUrl,
  seekVoiceTo,
  setVoicePlaybackSpeed,
  startVoiceRecording,
  stopVoicePlayback,
  stopVoiceRecording,
  subscribeVoiceEnded,
  subscribeVoiceProgress,
} from '../utils/soundEffects';

const VOICE_SPEED_OPTIONS = [1, 1.2, 1.3, 1.5, 2] as const;
import { AvatarBadge } from './AvatarBadge';
import { RankTierBadge } from './RankTierBadge';
import { AmbientAuraBackdrop } from './AmbientAuraBackdrop';
import { getGlassSurfaceStyle } from './LiquidGlassCard';
import { GenieWarpContainer, useGenieModalWarp } from './GenieWarpView';
import { ChatMessage, UserProfile } from '../types/noorflow';
import { isAdminUser } from '../utils/moderation';
import {
  classifyCalendarDayStatus,
  computeMemberSeasonHistory,
  computeSeasonalRank,
  computeUserStats,
  getCalendarDayColors,
  getDailyChallenges,
  getFridayRecommendedSurah,
  isFriday,
  PRAYER_META,
  PRAYER_ORDER,
  scoreDailyLog,
  toDateKey,
} from '../utils/prayerTimes';

const QUICK_CHIPS = [
  'Assalamu Alaikum everyone 🌙',
  'Heading to Masjid for Jamaat!',
  'How is everyone’s day going?',
];

const QUICK_EMOJIS = ['🌙', '🤲', '🕌', '❤️', '👍', '😂', '🔥', '✨', '😊', '🙏', '💯', '✅'];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function formatMsgTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatVoiceDuration(sec?: number): string {
  const safe = Math.max(0, Math.round(sec ?? 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

const VOICE_WAVE_BASE = [0.38, 0.72, 0.54, 0.92, 0.65, 0.45, 0.85, 0.98, 0.58, 0.76, 0.48, 0.68];

function getVoiceWaveBars(seedId: string): number[] {
  let hash = 0;
  for (let i = 0; i < seedId.length; i += 1) {
    hash = (hash * 31 + seedId.charCodeAt(i)) % 997;
  }
  return VOICE_WAVE_BASE.map((val, idx) => {
    const shift = ((hash + idx * 17) % 5) * 0.08 - 0.14;
    return Math.max(0.28, Math.min(1, val + shift));
  });
}

function getHijriMonthYear(year: number, month: number): string {
  try {
    return new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(year, month, 15));
  } catch {
    return 'Hijri Calendar';
  }
}

interface MemberMetaSnapshot {
  name: string;
  emblemId?: string;
  streak: number;
  goldRing: boolean;
  isAdmin: boolean;
  tierIndex: number;
  trialStartedAt?: number;
  allTimePoints: number;
}

interface ChatMessageRowProps {
  msg: ChatMessage;
  isMe: boolean;
  senderMeta?: MemberMetaSnapshot;
  nowMs: number;
  isPlayingVoice: boolean;
  voicePositionMs: number;
  voiceDurationMs: number;
  voiceSpeed: number;
  isActionsOpen: boolean;
  unreadDividerCount?: number;
  theme: NoorTheme;
  onToggleActions: (msgId: string) => void;
  onToggleVoicePlay: (msg: ChatMessage) => void;
  onSeekVoice: (msg: ChatMessage, positionMs: number) => void;
  onCycleVoiceSpeed: (msgId: string) => void;
  onOpenLightbox: (uri: string) => void;
  onRetryMessage: (msg: ChatMessage) => void;
}

const ChatMessageRow: React.FC<ChatMessageRowProps> = memo(
  ({
    msg,
    isMe,
    senderMeta,
    nowMs,
    isPlayingVoice,
    voicePositionMs,
    voiceDurationMs,
    voiceSpeed,
    isActionsOpen,
    unreadDividerCount,
    theme,
    onToggleActions,
    onToggleVoicePlay,
    onSeekVoice,
    onCycleVoiceSpeed,
    onOpenLightbox,
    onRetryMessage,
  }) => {
    const senderName = isMe ? 'You' : senderMeta?.name ?? 'Member';
    const senderStreak = senderMeta?.streak ?? 0;
    const voiceTrackWidthRef = useRef<number>(140);
    const scrubRatioRef = useRef<number | null>(null);
    const seekTouchStartRef = useRef<{ x: number; y: number } | null>(null);
    const [scrubRatio, setScrubRatio] = useState<number | null>(null);
    const onSeekVoiceRef = useRef(onSeekVoice);
    onSeekVoiceRef.current = onSeekVoice;
    const voiceMsgRef = useRef(msg);
    voiceMsgRef.current = msg;
    const totalVoiceMsRef = useRef(1000);
    const [liveVoicePos, setLiveVoicePos] = useState<{ positionMs: number; durationMs: number } | null>(
      null
    );

    useEffect(() => {
      if (!isPlayingVoice || !msg.audioDataUrl) {
        setLiveVoicePos(null);
        return;
      }
      return subscribeVoiceProgress((ev) => {
        if (ev.messageId === msg.id) {
          setLiveVoicePos({ positionMs: ev.positionMs, durationMs: ev.durationMs });
        }
      });
    }, [isPlayingVoice, msg.id, msg.audioDataUrl]);

    const effectivePosMs = liveVoicePos?.positionMs ?? voicePositionMs;
    const effectiveDurMs = liveVoicePos?.durationMs ?? voiceDurationMs;
    const totalVoiceMs = Math.max(
      1000,
      effectiveDurMs || (msg.audioDurationSec ?? 1) * 1000
    );
    totalVoiceMsRef.current = totalVoiceMs;
    const voiceSeekPan = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gs) =>
          Math.abs(gs.dx) > 6 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.35,
        onPanResponderTerminationRequest: (_, gs) => Math.abs(gs.dy) > Math.abs(gs.dx),
        onPanResponderGrant: (e) => {
          const w = voiceTrackWidthRef.current || 140;
          const r = Math.max(0, Math.min(1, e.nativeEvent.locationX / w));
          scrubRatioRef.current = r;
          setScrubRatio(r);
        },
        onPanResponderMove: (e) => {
          const w = voiceTrackWidthRef.current || 140;
          const r = Math.max(0, Math.min(1, e.nativeEvent.locationX / w));
          scrubRatioRef.current = r;
          setScrubRatio(r);
        },
        onPanResponderRelease: () => {
          const finalRatio = scrubRatioRef.current;
          scrubRatioRef.current = null;
          setScrubRatio(null);
          if (finalRatio !== null) {
            onSeekVoiceRef.current(voiceMsgRef.current, Math.round(finalRatio * totalVoiceMsRef.current));
          }
        },
        onPanResponderTerminate: () => {
          const finalRatio = scrubRatioRef.current;
          scrubRatioRef.current = null;
          setScrubRatio(null);
          if (finalRatio !== null) {
            onSeekVoiceRef.current(voiceMsgRef.current, Math.round(finalRatio * totalVoiceMsRef.current));
          }
        },
      })
    ).current;
    const baseVoiceRatio = Math.max(0, Math.min(1, effectivePosMs / totalVoiceMs));
    const activeVoiceRatio = scrubRatio !== null ? scrubRatio : baseVoiceRatio;
    const totalVoiceSec = Math.max(1, Math.round(totalVoiceMs / 1000));
    const elapsedVoiceSec = Math.min(
      totalVoiceSec,
      Math.floor((activeVoiceRatio * totalVoiceMs + 250) / 1000)
    );
    const voiceBars = useMemo(
      () => (msg.audioDataUrl ? getVoiceWaveBars(msg.id) : []),
      [msg.audioDataUrl, msg.id]
    );

    return (
      <View style={{ width: '100%', alignItems: isMe ? 'flex-end' : 'flex-start' }}>
        {unreadDividerCount && unreadDividerCount > 0 ? (
          <View
            style={{
              alignSelf: 'center',
              backgroundColor: theme.primaryLight,
              borderColor: theme.borderStrong,
              borderWidth: 1,
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 4,
              marginBottom: 8,
              marginTop: 2,
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primaryDark }}>
              • {unreadDividerCount} Unread {unreadDividerCount === 1 ? 'Message' : 'Messages'} •
            </Text>
          </View>
        ) : null}
        <View
          style={[
            styles.msgRow,
            isMe ? { justifyContent: 'flex-end' } : { justifyContent: 'flex-start' },
          ]}
        >
          {!isMe && (
            <AvatarBadge
              emblemId={senderMeta?.emblemId}
              size={30}
              goldRing={Boolean(senderMeta?.goldRing)}
              seasonTierIndex={senderMeta?.tierIndex ?? 0}
              trialStartedAt={senderMeta?.trialStartedAt}
              nowMs={nowMs}
              allowAdminUnlock={Boolean(senderMeta?.isAdmin)}
            />
          )}

          <View
            style={[
              styles.bubble,
              !isMe && !theme.isDark ? getGlassSurfaceStyle(theme, 'warmPearl') : null,
              {
                backgroundColor: isMe
                  ? theme.isDark
                    ? '#475569'
                    : 'rgba(255, 236, 239, 0.88)'
                  : theme.isDark
                    ? theme.surface
                    : 'rgba(255, 255, 255, 0.72)',
                borderColor: isActionsOpen
                  ? isMe
                    ? theme.warmTangerine
                    : theme.primary
                  : isMe
                    ? theme.isDark
                      ? 'rgba(214, 181, 109, 0.45)'
                      : 'rgba(184, 59, 102, 0.22)'
                    : theme.isDark
                      ? theme.border
                      : 'rgba(255, 255, 255, 0.88)',
                borderWidth: isActionsOpen ? 2 : 1,
                borderRadius: 18,
              },
            ]}
          >
            <Pressable onPress={() => onToggleActions(msg.id)}>
              <Text
                style={[
                  styles.senderName,
                  { color: isMe ? (theme.isDark ? '#FEF3C7' : theme.primary) : theme.isDark ? theme.inkPrimary : theme.primary },
                ]}
              >
                {senderName} · 🔥{senderStreak}d
              </Text>

              {msg.replyTo && (
                <View
                  style={[
                    styles.replyQuote,
                    {
                      borderLeftColor: isMe ? (theme.isDark ? '#FCD34D' : theme.primary) : theme.isDark ? theme.inkPrimary : theme.primary,
                      backgroundColor: isMe
                        ? theme.isDark
                          ? 'rgba(255,255,255,0.12)'
                          : 'rgba(255,255,255,0.56)'
                        : theme.isDark
                          ? theme.surface
                          : 'rgba(255,255,255,0.58)',
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: isMe ? (theme.isDark ? '#FFF' : theme.primary) : theme.isDark ? theme.inkPrimary : theme.primary,
                    }}
                  >
                    {msg.replyTo.senderName}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11,
                      color: isMe ? (theme.isDark ? '#E5E7EB' : theme.textSecondary) : theme.textMuted,
                    }}
                    numberOfLines={1}
                  >
                    {msg.replyTo.hasAudio && !msg.replyTo.text
                      ? '🎤 Voice message'
                      : msg.replyTo.hasImage && !msg.replyTo.text
                        ? '📷 Photo'
                        : msg.replyTo.text}
                  </Text>
                </View>
              )}
            </Pressable>

            {msg.imageDataUrl && (
              <TouchableOpacity activeOpacity={0.88} onPress={() => onOpenLightbox(msg.imageDataUrl!)}>
                <Image source={{ uri: msg.imageDataUrl }} style={styles.chatImage} />
              </TouchableOpacity>
            )}

            {msg.audioDataUrl && (
              <View style={styles.voiceBubbleOuter}>
                <View style={styles.voiceBubbleRow}>
                  <Pressable
                    onPress={() => onToggleVoicePlay(msg)}
                    hitSlop={10}
                    style={({ pressed }) => [
                      styles.voicePlayBtn,
                      {
                        backgroundColor: isMe
                          ? theme.isDark
                            ? 'rgba(255,255,255,0.22)'
                            : 'rgba(255, 255, 255, 0.85)'
                          : theme.primaryLight,
                        opacity: pressed ? 0.65 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name={isPlayingVoice ? 'pause' : 'play'}
                      size={17}
                      color={isMe ? (theme.isDark ? '#FFFFFF' : theme.primary) : theme.primary}
                    />
                  </Pressable>
                  <View
                    style={styles.voiceSeekCol}
                    onLayout={(e) => {
                      const w = e.nativeEvent.layout.width;
                      if (w > 20) voiceTrackWidthRef.current = w;
                    }}
                    onTouchStart={(e) => {
                      seekTouchStartRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
                    }}
                    onTouchEnd={(e) => {
                      const start = seekTouchStartRef.current;
                      seekTouchStartRef.current = null;
                      if (!start || scrubRatioRef.current !== null) return;
                      const dx = Math.abs(e.nativeEvent.pageX - start.x);
                      const dy = Math.abs(e.nativeEvent.pageY - start.y);
                      if (dx < 6 && dy < 6) {
                        const w = voiceTrackWidthRef.current || 140;
                        const r = Math.max(0, Math.min(1, e.nativeEvent.locationX / w));
                        onSeekVoiceRef.current(voiceMsgRef.current, Math.round(r * totalVoiceMsRef.current));
                      }
                    }}
                    {...voiceSeekPan.panHandlers}
                  >
                    <View pointerEvents="none" style={styles.voiceWaveWrap}>
                      {voiceBars.map((ratio, idx) => {
                        const barThreshold = (idx + 0.5) / voiceBars.length;
                        const isBarPlayed =
                          activeVoiceRatio >= barThreshold ||
                          (isPlayingVoice && idx === 0 && activeVoiceRatio > 0);
                        return (
                          <View
                            key={idx}
                            style={[
                              styles.voiceWaveBar,
                              {
                                height: Math.round(7 + ratio * 12),
                                backgroundColor: isBarPlayed
                                  ? isMe
                                    ? theme.isDark
                                      ? '#FDE68A'
                                      : theme.primary
                                    : theme.primary
                                  : isMe
                                    ? theme.isDark
                                      ? 'rgba(255,255,255,0.44)'
                                      : 'rgba(184, 59, 102, 0.28)'
                                    : `${theme.textMuted}66`,
                              },
                            ]}
                          />
                        );
                      })}
                    </View>
                    <View
                      pointerEvents="none"
                      style={[
                        styles.voiceProgressTrack,
                        {
                          backgroundColor: isMe
                            ? theme.isDark
                              ? 'rgba(255,255,255,0.28)'
                              : 'rgba(184, 59, 102, 0.20)'
                            : theme.borderStrong,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.voiceProgressFill,
                          {
                            width: `${Math.round(activeVoiceRatio * 1000) / 10}%`,
                            backgroundColor: isMe ? (theme.isDark ? '#FDE68A' : theme.primary) : theme.primary,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.voiceProgressThumb,
                          {
                            left: `${Math.round(activeVoiceRatio * 1000) / 10}%`,
                            backgroundColor: isMe ? (theme.isDark ? '#FEF08A' : theme.primaryDark) : theme.primaryDark,
                            borderColor: isMe && theme.isDark ? '#334155' : '#FFFFFF',
                            transform: [
                              { translateX: -5 },
                              { scale: scrubRatio !== null ? 1.25 : 1 },
                            ],
                          },
                        ]}
                      />
                    </View>
                  </View>
                  <Pressable
                    onPress={() => onCycleVoiceSpeed(msg.id)}
                    hitSlop={12}
                    style={({ pressed }) => [
                      styles.voiceSpeedPill,
                      {
                        backgroundColor:
                          voiceSpeed > 1
                            ? isMe
                              ? theme.isDark
                                ? '#FDE68A'
                                : theme.primary
                              : theme.primary
                            : isMe
                              ? theme.isDark
                                ? 'rgba(255,255,255,0.22)'
                                : 'rgba(255,255,255,0.72)'
                              : theme.surface,
                        borderColor: isMe ? (theme.isDark ? 'rgba(255,255,255,0.35)' : 'rgba(184, 59, 102, 0.22)') : theme.borderStrong,
                        opacity: pressed ? 0.72 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.voiceSpeedTxt,
                        {
                          color:
                            voiceSpeed > 1
                              ? isMe
                                ? theme.isDark
                                  ? '#334155'
                                  : '#FFFFFF'
                                : theme.primaryText
                              : isMe
                                ? theme.isDark
                                  ? '#FFFFFF'
                                  : theme.primary
                                : theme.text,
                        },
                      ]}
                    >
                      {voiceSpeed}x
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.voiceMetaRow}>
                  <Text
                    style={[
                      styles.voiceDurText,
                      { color: isMe ? (theme.isDark ? '#FFF7E6' : theme.textSecondary) : theme.textSecondary },
                    ]}
                  >
                    {formatVoiceDuration(elapsedVoiceSec)} / {formatVoiceDuration(totalVoiceSec)}
                  </Text>
                  {isPlayingVoice && (
                    <Text style={[styles.voiceLiveTag, { color: isMe ? (theme.isDark ? '#FDE68A' : theme.primary) : theme.primary }]}>
                      ● Playing
                    </Text>
                  )}
                </View>
              </View>
            )}

            <Pressable onPress={() => onToggleActions(msg.id)}>
              {msg.text ? (
                <Text style={[styles.msgText, { color: isMe ? (theme.isDark ? '#FFFFFF' : theme.text) : theme.inkPrimary }]}>
                  {msg.text}
                </Text>
              ) : null}

              <View style={styles.timeRow}>
                {msg.editedAt && (
                  <Text
                    style={{
                      fontSize: 10,
                      color: isMe ? (theme.isDark ? '#FEF3C7' : theme.primary) : theme.textMuted,
                    }}
                  >
                    edited ·
                  </Text>
                )}
                {isMe && msg.deliveryStatus === 'failed' ? (
                  <TouchableOpacity
                    onPress={() => onRetryMessage(msg)}
                    delayPressIn={0}
                    hitSlop={8}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
                  >
                    <Ionicons name="alert-circle-outline" size={12} color={theme.isDark ? '#FEE2E2' : theme.danger} />
                    <Text style={{ fontSize: 10, fontWeight: '700', color: theme.isDark ? '#FEE2E2' : theme.danger }}>
                      Failed · Tap to retry
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <Text
                    style={{
                      fontSize: 10,
                      color: isMe ? (theme.isDark ? '#FEF3C7' : theme.primary) : theme.textMuted,
                    }}
                  >
                    {formatMsgTime(msg.serverCreatedAt ?? msg.createdAt)}{' '}
                    {isMe ? (msg.deliveryStatus === 'sending' ? '· Sending' : '✓✓') : ''}
                  </Text>
                )}
              </View>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }
);

interface MemberDirectoryRowProps {
  member: UserProfile;
  meta?: MemberMetaSnapshot;
  isMe: boolean;
  nowMs: number;
  theme: NoorTheme;
  onOpenCalendar: (member: UserProfile) => void;
  onMention: (memberName: string) => void;
}

const MemberDirectoryRow: React.FC<MemberDirectoryRowProps> = memo(
  ({ member, meta, isMe, nowMs, theme, onOpenCalendar, onMention }) => {
    const isMemberOnline = Boolean(member.online || isMe);
    return (
      <TouchableOpacity
        activeOpacity={0.82}
        delayPressIn={0}
        onPress={() => onOpenCalendar(member)}
        style={[
          styles.memberCard,
          theme.isDark
            ? {
                backgroundColor: isMe ? theme.primaryLight : theme.surfaceSoft,
                borderColor: isMe ? theme.borderStrong : theme.border,
              }
            : isMe
              ? {
                  backgroundColor: '#FFF5F8',
                  borderColor: 'rgba(184, 59, 102, 0.22)',
                }
              : getGlassSurfaceStyle(theme, 'warmPearl'),
        ]}
      >
        <AvatarBadge
          emblemId={meta?.emblemId ?? member.emblemId}
          size={42}
          goldRing={Boolean(meta?.goldRing)}
          seasonTierIndex={meta?.tierIndex ?? 0}
          trialStartedAt={meta?.trialStartedAt ?? member.createdAt}
          nowMs={nowMs}
          allowAdminUnlock={Boolean(meta?.isAdmin)}
        />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[styles.memberName, { color: isMe && !theme.isDark ? theme.primary : theme.inkPrimary }]} numberOfLines={1}>
              {member.name || 'Member'}
            </Text>
            {isMe && (
              <View
                style={[
                  styles.youPill,
                  { backgroundColor: theme.isDark ? theme.emeraldTint : '#FFD9E3' },
                ]}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '800',
                    color: theme.isDark ? theme.emeraldDeep : theme.goldText,
                  }}
                >
                  You
                </Text>
              </View>
            )}
          </View>
          <Text style={[styles.memberMeta, { color: theme.textMuted }]}>
            {isMemberOnline && (
              <Text style={{ color: theme.isDark ? theme.emeraldDeep : theme.success, fontWeight: '700' }}>
                ● Online ·{' '}
              </Text>
            )}
            <Text style={{ color: theme.isDark ? '#D97706' : theme.goldText, fontWeight: '700' }}>
              🔥 {meta?.streak ?? 0}d
            </Text>
            {' · '}
            <Text style={{ color: theme.inkPrimary, fontWeight: '700' }}>
              {meta?.allTimePoints ?? 0} pts
            </Text>
          </Text>
        </View>
        <View style={styles.memberActions}>
          <TouchableOpacity
            style={[
              styles.calBtnPill,
              theme.isDark
                ? { backgroundColor: theme.surface, borderColor: theme.borderStrong }
                : getGlassSurfaceStyle(theme, 'neuControl'),
              { borderRadius: 999 },
            ]}
            delayPressIn={0}
            onPress={() => onOpenCalendar(member)}
          >
            <Ionicons name="calendar-outline" size={13} color={theme.inkPrimary} />
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.inkPrimary }}>Calendar</Text>
          </TouchableOpacity>
          {!isMe && (
            <TouchableOpacity
              style={[
                styles.mentionBtnPill,
                {
                  backgroundColor: theme.primary,
                  borderRadius: 999,
                },
              ]}
              delayPressIn={0}
              onPress={() => onMention(member.name || 'Member')}
            >
              <Ionicons name="chatbubble-outline" size={12} color={theme.primaryText} />
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.primaryText }}>@Mention</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  }
);

let persistedChatDraft = '';

const CommunityChatModalInner: React.FC = React.memo(() => {
  const insets = useSafeAreaInsets();
  const {
    theme,
    now,
    setChatModalOpen,
    community,
    profile,
    isGuest,
    signInWithGoogleAccount,
    updateProfile,
    masjids,
    isAdmin,
    myModeration,
  } = useNoorFlow();
  const {
    chats,
    validateChatText,
    sendChatMessage,
    retryChatMessage,
    editChatMessage,
    submitChatReport,
    markChatsSeen,
    clearChatForMe,
    setTypingStatus,
    setCommunityChatVisible,
  } = useNoorFlowChat();
  const { chatGenieOrigin, chatGenieKey } = useNoorFlowOverlays();
  const {
    hasGenieOpen,
    warpPhase,
    warpKey,
    requestClose,
    handleWarpComplete,
  } = useGenieModalWarp(chatGenieKey, () => setChatModalOpen(false));

  const [subTab, setSubTab] = useState<'chat' | 'members'>('chat');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState(persistedChatDraft);
  const draftRef = useRef(persistedChatDraft);
  const [emojiBarOpen, setEmojiBarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessage['replyTo'] | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [activeMsgId, setActiveMsgId] = useState<string | null>(null);
  const [infoMsgId, setInfoMsgId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [blockedSenderIds, setBlockedSenderIds] = useState<string[]>([]);

  useEffect(() => {
    AsyncStorage.getItem('@noorflow_blocked_senders_v1')
      .then((raw) => {
        if (!raw) return;
        const parsed = safeJsonParse<unknown>(raw, null);
        if (Array.isArray(parsed)) setBlockedSenderIds(parsed.filter((s) => typeof s === 'string'));
      })
      .catch(() => {});
  }, []);

  // Member Calendar Inspection state (matches screen recording full scroll-down interface)
  const [historyMemberId, setHistoryMemberId] = useState<string | null>(null);
  const [seasonRankedOpen, setSeasonRankedOpen] = useState(false);
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number | null>(null);
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [calDateKey, setCalDateKey] = useState(toDateKey(now));

  const isChatThreadActive = subTab === 'chat' && !historyMemberId;
  useEffect(() => {
    setCommunityChatVisible(isChatThreadActive);
    return () => setCommunityChatVisible(false);
  }, [isChatThreadActive, setCommunityChatVisible]);

  const { height: winH } = useWindowDimensions();
  const chatListRef = useRef<FlatList<ChatMessage> | null>(null);
  const chatInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isKbOpen, setIsKbOpen] = useState(false);
  const isKbOpenRef = useRef(false);
  const isNearBottomRef = useRef(true);
  const chatLayoutHRef = useRef(0);
  const lastChatResizeAtRef = useRef(0);
  const userDraggingChatRef = useRef(false);
  const reversedCountRef = useRef(0);
  const scrollToBottom = useCallback((animated: boolean) => {
    if (reversedCountRef.current > 0) {
      chatListRef.current?.scrollToOffset({ offset: 0, animated });
    }
  }, []);
  const modalSlideY = useRef(new Animated.Value(hasGenieOpen ? 0 : Math.min(winH || 800, 120))).current;
  const infoOpacity = useRef(new Animated.Value(0.65)).current;
  const infoScale = useRef(new Animated.Value(0.96)).current;

  useEffect(() => {
    if (!infoMsgId) return;
    infoOpacity.setValue(0.65);
    infoScale.setValue(0.96);
    Animated.parallel([
      Animated.timing(infoOpacity, {
        toValue: 1,
        duration: 110,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(infoScale, {
        toValue: 1,
        duration: 115,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [infoMsgId, infoOpacity, infoScale]);

  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [sendingVoice, setSendingVoice] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [voiceSpeedMap, setVoiceSpeedMap] = useState<Record<string, number>>({});
  const [seekOverrideMap, setSeekOverrideMap] = useState<
    Record<string, { positionMs: number; durationMs: number }>
  >({});
  const voiceProgressRef = useRef<Record<string, { positionMs: number; durationMs: number }>>({});
  const voiceSpeedMapRef = useRef<Record<string, number>>({});
  const lastSentGuardRef = useRef<{ sig: string; at: number }>({ sig: '', at: 0 });
  const [voiceToast, setVoiceToast] = useState<string | null>(null);
  const voiceToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recPulseAnim = useRef(new Animated.Value(1)).current;
  const autoStopVoiceRef = useRef<() => void>(() => {});

  const showVoiceHint = useCallback((msg: string) => {
    setVoiceToast(msg);
    if (voiceToastTimerRef.current) clearTimeout(voiceToastTimerRef.current);
    voiceToastTimerRef.current = setTimeout(() => setVoiceToast(null), 2000);
  }, []);

  useEffect(() => {
    if (hasGenieOpen) {
      modalSlideY.setValue(0);
      return;
    }
    modalSlideY.setValue(Math.min(winH || 800, 110));
    Animated.timing(modalSlideY, {
      toValue: 0,
      duration: 145,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [hasGenieOpen, modalSlideY, winH]);

  useEffect(() => {
    const onShow = () => {
      lastChatResizeAtRef.current = Date.now();
      isKbOpenRef.current = true;
      setIsKbOpen(true);
      if (isNearBottomRef.current) {
        requestAnimationFrame(() => scrollToBottom(false));
      }
    };
    const onHide = () => {
      lastChatResizeAtRef.current = Date.now();
      isKbOpenRef.current = false;
      setIsKbOpen(false);
    };
    const subs = [
      Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', onShow),
      Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', onHide),
    ];
    return () => {
      subs.forEach((s) => s.remove());
    };
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (infoMsgId) {
        setInfoMsgId(null);
        return true;
      }
      if (activeMsgId) {
        setActiveMsgId(null);
        return true;
      }
      if (lightboxImage) {
        setLightboxImage(null);
        return true;
      }
      if (historyMemberId) {
        setHistoryMemberId(null);
        return true;
      }
      if (isRecordingVoice) {
        cancelVoiceRecording().catch(() => {});
        setIsRecordingVoice(false);
        setRecordingSec(0);
      }
      stopVoicePlayback().catch(() => {});
      setPlayingVoiceId(null);
      isKbOpenRef.current = false;
      setIsKbOpen(false);
      Keyboard.dismiss();
      setActiveMsgId(null);
      requestClose();
      return true;
    });
    return () => sub.remove();
  }, [infoMsgId, activeMsgId, lightboxImage, historyMemberId, isRecordingVoice, requestClose]);

  useEffect(() => {
    if (!isRecordingVoice) {
      recPulseAnim.setValue(1);
      return;
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(recPulseAnim, { toValue: 0.35, duration: 480, useNativeDriver: true }),
        Animated.timing(recPulseAnim, { toValue: 1, duration: 480, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [isRecordingVoice, recPulseAnim]);

  useEffect(() => {
    const unsubEnded = subscribeVoiceEnded((endedId) => {
      setPlayingVoiceId((curr) => (curr === endedId ? null : curr));
    });
    const unsubProgress = subscribeVoiceProgress(({ messageId, positionMs, durationMs }) => {
      voiceProgressRef.current[messageId] = { positionMs, durationMs };
    });
    return () => {
      unsubEnded();
      unsubProgress();
      if (voiceToastTimerRef.current) clearTimeout(voiceToastTimerRef.current);
      stopVoicePlayback().catch(() => {});
      cancelVoiceRecording().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!isRecordingVoice) return;
    const timer = setInterval(() => {
      setRecordingSec((prev) => {
        if (prev >= 58) {
          setTimeout(() => autoStopVoiceRef.current(), 0);
          return prev;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecordingVoice]);

  const memberMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of community) map.set(u.id, u);
    return map;
  }, [community]);

  const clearedAt = profile.chatClearedAt ?? 0;

  const unseenIncomingIds = useMemo(() => {
    if (isGuest || !profile.id) return [];
    const publicVisible = chats.filter(
      (m) =>
        (m.recipientId === 'public' || m.threadId === 'public') &&
        (m.createdAt ?? 0) > clearedAt
    );
    return getUnseenIncomingChatIds(publicVisible, profile.id);
  }, [chats, clearedAt, isGuest, profile.id]);

  useEffect(() => {
    if (subTab !== 'chat' || historyMemberId || isGuest) return;
    if (unseenIncomingIds.length > 0) {
      markChatsSeen(unseenIncomingIds).catch(() => {});
    }
  }, [subTab, historyMemberId, isGuest, unseenIncomingIds, markChatsSeen]);

  const infoMsg = useMemo(
    () => (infoMsgId ? chats.find((m) => m.id === infoMsgId) ?? null : null),
    [infoMsgId, chats]
  );

  const infoSeenSummary = useMemo(
    () => (infoMsg ? getMessageSeenSummary(infoMsg, community, profile.id) : null),
    [infoMsg, community, profile.id]
  );

  const activeActionMsg = useMemo(
    () => (activeMsgId ? chats.find((m) => m.id === activeMsgId) ?? null : null),
    [activeMsgId, chats]
  );
  const activeActionIsMe = Boolean(activeActionMsg && activeActionMsg.senderId === profile.id);
  const activeActionSenderName = activeActionMsg
    ? activeActionIsMe
      ? 'You'
      : memberMap.get(activeActionMsg.senderId)?.name ?? 'Member'
    : '';

  const totalPublicMessagesCount = useMemo(
    () =>
      chats.filter(
        (m) =>
          (m.recipientId === 'public' || m.threadId === 'public') &&
          (m.serverCreatedAt ?? m.createdAt) > clearedAt
      ).length,
    [chats, clearedAt]
  );

  const visibleMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    const blockedSet = new Set(blockedSenderIds);
    const list = chats
      .filter(
        (m) =>
          (m.recipientId === 'public' || m.threadId === 'public') &&
          (m.serverCreatedAt ?? m.createdAt) > clearedAt &&
          !blockedSet.has(m.senderId)
      )
      .sort(compareChatMessages);
    if (!q) return list;
    return list.filter((m) => {
      const sName = memberMap.get(m.senderId)?.name?.toLowerCase() ?? '';
      return (m.text || '').toLowerCase().includes(q) || sName.includes(q);
    });
  }, [chats, clearedAt, search, memberMap, blockedSenderIds]);

  // Inverted data (index 0 = newest/bottom) guarantees instant bottom/unread start with zero top-to-bottom lag
  const reversedMessages = useMemo(() => [...visibleMessages].reverse(), [visibleMessages]);
  reversedCountRef.current = reversedMessages.length;

  const [unreadBoundary, setUnreadBoundary] = useState<{ firstId: string; count: number } | null>(null);
  const unreadSnapshotCapturedRef = useRef(false);
  const initialUnreadAnchoredRef = useRef(false);

  useEffect(() => {
    if (unreadSnapshotCapturedRef.current) return;
    if (chats.length === 0) return;
    unreadSnapshotCapturedRef.current = true;
    if (!isGuest && profile.id) {
      const publicMsgs = chats
        .filter(
          (m) =>
            (m.recipientId === 'public' || m.threadId === 'public') &&
            (m.serverCreatedAt ?? m.createdAt) > clearedAt
        )
        .sort(compareChatMessages);
      const unseenSet = new Set(getUnseenIncomingChatIds(publicMsgs, profile.id));
      if (unseenSet.size > 0) {
        const firstUnread = publicMsgs.find((m) => unseenSet.has(m.id));
        if (firstUnread) {
          setUnreadBoundary({ firstId: firstUnread.id, count: unseenSet.size });
        }
      }
    }
  }, [chats, clearedAt, isGuest, profile.id]);

  const unreadAnchorIndex = useMemo(() => {
    if (!unreadBoundary || search.trim()) return -1;
    return reversedMessages.findIndex((m) => m.id === unreadBoundary.firstId);
  }, [unreadBoundary, search, reversedMessages]);

  const initialChatNumToRender = useMemo(
    () => (unreadAnchorIndex > 4 ? Math.min(50, unreadAnchorIndex + 5) : 16),
    [unreadAnchorIndex]
  );

  useEffect(() => {
    if (subTab === 'chat' && !historyMemberId) {
      initialUnreadAnchoredRef.current = false;
    }
  }, [subTab, historyMemberId]);

  const sortedMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...community]
      .filter((u) => !q || (u.name || '').toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.id === profile.id) return -1;
        if (b.id === profile.id) return 1;
        return Number(b.online) - Number(a.online) || (a.name || '').localeCompare(b.name || '');
      });
  }, [community, profile.id, search]);

  const typingNames = useMemo(() => {
    const cutoff = Date.now() - 6000;
    return community
      .filter(
        (u) =>
          u.id !== profile.id &&
          u.typingTo === 'public' &&
          (u.typingAt ?? 0) >= cutoff
      )
      .map((u) => u.name);
  }, [community, profile.id]);

  const minuteKey = Math.floor(now.getTime() / 60_000);
  const memberMetaMap = useMemo(() => {
    const map = new Map<string, MemberMetaSnapshot>();
    const refNow = new Date(minuteKey * 60_000);
    for (const u of community) {
      const st = computeUserStats(u, refNow);
      const sr = computeSeasonalRank(u, refNow);
      map.set(u.id, {
        name: u.name || 'Member',
        emblemId: u.emblemId,
        streak: st.currentStreak,
        goldRing: st.goldCrescentUnlocked || isAdminUser(u.email, u.isGuest),
        isAdmin: isAdminUser(u.email, u.isGuest),
        tierIndex: sr.tierIndex,
        trialStartedAt: u.avatarTrialStartedAt ?? u.createdAt,
        allTimePoints: st.allTimePoints,
      });
    }
    return map;
  }, [community, minuteKey]);

  // All hooks must sit unconditionally before this early return
  const handleToggleActions = useCallback((msgId: string) => {
    setActiveMsgId((prev) => (prev === msgId ? null : msgId));
  }, []);

  const handleToggleVoicePlay = useCallback(
    async (msg: ChatMessage) => {
      if (!msg.audioDataUrl) return;
      if (playingVoiceId === msg.id) {
        setPlayingVoiceId(null);
        void stopVoicePlayback();
        return;
      }
      const existing = voiceProgressRef.current[msg.id];
      const fallbackDurMs = Math.max(1000, (msg.audioDurationSec ?? 1) * 1000);
      const totalDurMs = existing?.durationMs || fallbackDurMs;
      const resumePosMs =
        existing && existing.positionMs > 0 && existing.positionMs < totalDurMs - 200
          ? existing.positionMs
          : 0;
      setPlayingVoiceId(msg.id);
      try {
        const res = await playVoiceDataUrl(
          msg.audioDataUrl,
          msg.id,
          voiceSpeedMapRef.current[msg.id] ?? 1,
          resumePosMs
        );
        if (res?.durationMs) {
          const entry = { positionMs: resumePosMs, durationMs: res.durationMs };
          voiceProgressRef.current[msg.id] = entry;
          setSeekOverrideMap((prev) => ({ ...prev, [msg.id]: entry }));
        }
      } catch {
        setPlayingVoiceId((curr) => (curr === msg.id ? null : curr));
        showVoiceHint('Could not play voice message');
      }
    },
    [playingVoiceId, showVoiceHint]
  );

  const handleSeekVoice = useCallback(
    (msg: ChatMessage, positionMs: number) => {
      const existing = voiceProgressRef.current[msg.id];
      const durMs = existing?.durationMs || Math.max(1000, (msg.audioDurationSec ?? 1) * 1000);
      const clampedMs = Math.max(0, Math.min(durMs, Math.round(positionMs)));
      const nextEntry = { positionMs: clampedMs, durationMs: durMs };
      voiceProgressRef.current[msg.id] = nextEntry;
      setSeekOverrideMap((prev) => ({ ...prev, [msg.id]: nextEntry }));
      if (playingVoiceId === msg.id) {
        void seekVoiceTo(msg.id, clampedMs);
      }
      HapticManager.selection();
    },
    [playingVoiceId, profile.chatHapticsEnabled]
  );

  const handleCycleVoiceSpeed = useCallback(
    (msgId: string) => {
      const curr = voiceSpeedMapRef.current[msgId] ?? 1;
      const idx = VOICE_SPEED_OPTIONS.indexOf(curr as (typeof VOICE_SPEED_OPTIONS)[number]);
      const next = VOICE_SPEED_OPTIONS[(idx + 1) % VOICE_SPEED_OPTIONS.length];
      voiceSpeedMapRef.current[msgId] = next;
      setVoiceSpeedMap((prev) => ({ ...prev, [msgId]: next }));
      if (playingVoiceId === msgId) {
        void setVoicePlaybackSpeed(next);
      }
    },
    [playingVoiceId]
  );

  const handleReplyMsg = useCallback((msg: ChatMessage, senderName: string) => {
    setEditingMsg(null);
    setReplyingTo({
      id: msg.id,
      senderId: msg.senderId,
      senderName,
      text:
        msg.text ||
        (msg.audioDataUrl
          ? 'Voice message'
          : msg.imageDataUrl
            ? 'Photo'
            : ''),
      hasImage: Boolean(msg.imageDataUrl),
      hasAudio: Boolean(msg.audioDataUrl),
    });
    setActiveMsgId(null);
    setTimeout(() => chatInputRef.current?.focus(), 60);
  }, []);

  const handleBlockSenderLocally = useCallback(
    (senderId: string, senderName: string) => {
      Alert.alert(
        `Hide Messages from ${senderName}?`,
        'Their chat messages will be hidden for you on this device. You can unhide anytime in Chat Settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Hide User',
            style: 'destructive',
            onPress: () => {
              setBlockedSenderIds((prev) => {
                const next = Array.from(new Set([...prev, senderId]));
                const serialized = safeJsonStringify(next);
                if (serialized) {
                  AsyncStorage.setItem('@noorflow_blocked_senders_v1', serialized).catch(() => {});
                }
                return next;
              });
              setActiveMsgId(null);
            },
          },
        ]
      );
    },
    []
  );

  const handleReportMsg = useCallback(
    (msg: ChatMessage, senderName: string) => {
      if (isGuest) {
        Alert.alert('Sign In Required', 'Please sign in with Google to report a message.');
        return;
      }
      const sendReason = (reason: string) => {
        void submitChatReport(msg, senderName, reason)
          .then(() => {
            setActiveMsgId(null);
            Alert.alert(
              'Report Submitted',
              'Thank you. The NoorFlow Admin has received this report for review.'
            );
          })
          .catch((e: unknown) => {
            Alert.alert(
              'Report Failed',
              e instanceof Error ? e.message : 'Could not submit report.'
            );
          });
      };
      Alert.alert('Report Message', `Why are you reporting ${senderName}'s message?`, [
        { text: 'Abusive / Foul Language', onPress: () => sendReason('Abusive / Foul Language') },
        { text: 'Harassment / Disrespect', onPress: () => sendReason('Harassment / Disrespect') },
        { text: 'Spam / Unwanted Promo', onPress: () => sendReason('Spam / Unwanted Promo') },
        { text: 'Cancel', style: 'cancel' },
      ]);
    },
    [isGuest, submitChatReport]
  );

  const handleEditMsg = useCallback((msg: ChatMessage) => {
    setReplyingTo(null);
    setEditingMsg(msg);
    draftRef.current = msg.text;
    setDraft(msg.text);
    setActiveMsgId(null);
  }, []);

  const handleOpenInfo = useCallback((msg: ChatMessage) => {
    setActiveMsgId(null);
    setInfoMsgId(msg.id);
  }, []);

  const renderChatItem = useCallback(
    ({ item: msg }: { item: ChatMessage }) => {
      const isMe = msg.senderId === profile.id;
      const prog = msg.audioDataUrl ? seekOverrideMap[msg.id] : undefined;
      return (
        <ChatMessageRow
          msg={msg}
          isMe={isMe}
          senderMeta={memberMetaMap.get(msg.senderId)}
          nowMs={minuteKey * 60_000}
          isPlayingVoice={playingVoiceId === msg.id}
          voicePositionMs={prog?.positionMs ?? 0}
          voiceDurationMs={prog?.durationMs ?? (msg.audioDurationSec ?? 1) * 1000}
          voiceSpeed={msg.audioDataUrl ? (voiceSpeedMap[msg.id] ?? 1) : 1}
          isActionsOpen={activeMsgId === msg.id}
          unreadDividerCount={
            unreadBoundary && unreadBoundary.firstId === msg.id && !search.trim()
              ? unreadBoundary.count
              : undefined
          }
          theme={theme}
          onToggleActions={handleToggleActions}
          onToggleVoicePlay={handleToggleVoicePlay}
          onSeekVoice={handleSeekVoice}
          onCycleVoiceSpeed={handleCycleVoiceSpeed}
          onOpenLightbox={setLightboxImage}
          onRetryMessage={retryChatMessage}
        />
      );
    },
    [
      profile.id,
      memberMetaMap,
      minuteKey,
      playingVoiceId,
      seekOverrideMap,
      voiceSpeedMap,
      activeMsgId,
      unreadBoundary,
      search,
      theme,
      handleToggleActions,
      handleToggleVoicePlay,
      handleSeekVoice,
      handleCycleVoiceSpeed,
      retryChatMessage,
    ]
  );

  const todayKey = toDateKey(now);
  const onlineCount = useMemo(
    () => countOnlineMembers(community, profile.id, minuteKey * 60_000 || Date.now()),
    [community, profile.id, minuteKey]
  );

  const openMemberCalendar = useCallback((member: UserProfile) => {
    setHistoryMemberId(member.id);
    setSeasonRankedOpen(false);
    setSelectedSeasonNum(null);
    setCalMonth(now.getMonth());
    setCalDateKey(todayKey);
  }, [now, todayKey]);

  const mentionInPublicChat = useCallback((memberName: string) => {
    setHistoryMemberId(null);
    setSubTab('chat');
    if (memberName && memberName !== profile.name) {
      setDraft((prev) => {
        const mention = `@${memberName} `;
        const next = prev.includes(mention) ? prev : `${prev ? `${prev.trimEnd()} ` : ''}${mention}`;
        persistedChatDraft = next;
        draftRef.current = next;
        return next;
      });
    }
  }, [profile.name]);

  const renderMemberItem = useCallback(
    ({ item: m }: { item: UserProfile }) => (
      <MemberDirectoryRow
        member={m}
        meta={memberMetaMap.get(m.id)}
        isMe={m.id === profile.id}
        nowMs={minuteKey * 60_000}
        theme={theme}
        onOpenCalendar={openMemberCalendar}
        onMention={mentionInPublicChat}
      />
    ),
    [memberMetaMap, profile.id, minuteKey, theme, openMemberCalendar, mentionInPublicChat]
  );

  const handleCloseModal = () => {
    if (isRecordingVoice) {
      cancelVoiceRecording().catch(() => {});
      setIsRecordingVoice(false);
      setRecordingSec(0);
    }
    stopVoicePlayback().catch(() => {});
    setPlayingVoiceId(null);
    isKbOpenRef.current = false;
    setIsKbOpen(false);
    Keyboard.dismiss();
    setActiveMsgId(null);
    setInfoMsgId(null);
    setHistoryMemberId(null);
    requestClose();
  };

  const handleStartVoice = async () => {
    if (isRecordingVoice || sendingVoice) return;
    try {
      setEmojiBarOpen(false);
      setVoiceToast(null);
      if (isKbOpenRef.current) {
        Keyboard.dismiss();
      }
      await startVoiceRecording();
      setRecordingSec(0);
      setIsRecordingVoice(true);
      HapticManager.tap();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unable to start voice recording';
      showVoiceHint(msg);
    }
  };

  const handleCancelVoice = async () => {
    setIsRecordingVoice(false);
    setRecordingSec(0);
    await cancelVoiceRecording();
  };

  const handleStopAndSendVoice = async () => {
    if (!isRecordingVoice || sendingVoice) return;
    setSendingVoice(true);
    setIsRecordingVoice(false);
    try {
      const res = await stopVoiceRecording();
      setRecordingSec(0);
      const reply = replyingTo ?? undefined;
      setReplyingTo(null);
      setActiveMsgId(null);
      await sendChatMessage({
        audioDataUrl: res.dataUrl,
        audioDurationSec: res.durationSec,
        replyTo: reply,
      });
      HapticManager.success();
      isNearBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom(true));
    } catch (e: unknown) {
      setRecordingSec(0);
      const errMsg = e instanceof Error ? e.message : 'Speak a bit longer to send';
      showVoiceHint(errMsg);
    } finally {
      setSendingVoice(false);
    }
  };

  autoStopVoiceRef.current = handleStopAndSendVoice;

  const handleDraftChange = (val: string) => {
    persistedChatDraft = val;
    draftRef.current = val;
    setDraft(val);
    if (editingMsg) return;
    if (val.trim()) {
      setTypingStatus('public');
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => setTypingStatus(null), 3500);
    } else {
      setTypingStatus(null);
    }
  };

  const handleSend = (overrideText?: string) => {
    const clean = (overrideText ?? draftRef.current).trim();
    if (!clean) return;

    const check = validateChatText(clean);
    if (!check.ok) {
      Alert.alert(
        myModeration.isMutedInChat ? 'Chat Muted' : 'Message Blocked by Auto-Filter',
        check.reason || 'This message violates NoorFlow community rules.'
      );
      return;
    }

    const sig = `${editingMsg?.id ?? 'new'}:${clean}`;
    const nowTs = Date.now();
    if (sig === lastSentGuardRef.current.sig && nowTs - lastSentGuardRef.current.at < 650) {
      return;
    }
    lastSentGuardRef.current = { sig, at: nowTs };

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    setTypingStatus(null);

    if (editingMsg && !overrideText) {
      const id = editingMsg.id;
      setEditingMsg(null);
      persistedChatDraft = '';
      draftRef.current = '';
      setDraft('');
      setActiveMsgId(null);
      void editChatMessage(id, clean);
      return;
    }

    const reply = overrideText ? undefined : replyingTo ?? undefined;
    if (!overrideText) {
      persistedChatDraft = '';
      draftRef.current = '';
      setDraft('');
    }
    setReplyingTo(null);
    setActiveMsgId(null);
    setEmojiBarOpen(false);
    isNearBottomRef.current = true;
    void sendChatMessage({ text: clean, replyTo: reply });
    requestAnimationFrame(() => scrollToBottom(true));
  };

  const historyMember = historyMemberId ? memberMap.get(historyMemberId) ?? null : null;

  let modalBody: React.ReactNode = null;

  // Render full-page Scroll-Down Member Calendar view when a member is selected
  if (historyMember) {
    const historyMasjid = masjids.find((m) => m.id === historyMember.masjidId) || masjids[0];
    const historyStats = computeUserStats(historyMember, now);
    const historySeasons = computeMemberSeasonHistory(historyMember, now);
    const activeSeason =
      historySeasons.find((s) => s.seasonNumber === selectedSeasonNum) ??
      historySeasons[historySeasons.length - 1];
    const memberIsOnline = Boolean(historyMember.online || historyMember.id === profile.id);

    const historyYear = now.getFullYear();
    const totalCalDays = new Date(historyYear, calMonth + 1, 0).getDate();
    const firstWeekday = new Date(historyYear, calMonth, 1).getDay();
    const monthLongTitle = new Date(historyYear, calMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
    const hijriSubtitle = getHijriMonthYear(historyYear, calMonth);

    // Build exact 7-column calendar rows
    const calendarCells: Array<number | null> = [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: totalCalDays }, (_, i) => i + 1),
    ];
    while (calendarCells.length % 7 !== 0) calendarCells.push(null);
    const calendarWeeks: Array<Array<number | null>> = [];
    for (let i = 0; i < calendarCells.length; i += 7) {
      calendarWeeks.push(calendarCells.slice(i, i + 7));
    }

    const selectedDayLog = historyMember.logs?.[calDateKey];
    const cat1Score = scoreDailyLog(selectedDayLog);
    const [cy, cm, cd] = calDateKey.split('-').map(Number);
    const calDateObj = new Date(cy || now.getFullYear(), (cm || 1) - 1, cd || 1, 12, 0);
    const isCalFriday = isFriday(calDateObj);
    const dayChallenges = getDailyChallenges(calDateObj);
    const dayCompletedChallengeIds = selectedDayLog?.completedChallenges || [];
    const cat2SurahPts = cat1Score.fridaySurahCompleted ? 10 : 0;
    const cat2TotalPts = cat1Score.challengePoints + cat2SurahPts;
    const dayReflection = historyMember.reflections?.[calDateKey];
    const isTodaySelected = calDateKey === todayKey;
    const tasbihCyclesDisplay = isTodaySelected
      ? historyMember.tasbih?.todayTasbihFull ?? 0
      : selectedDayLog?.tasbihFullToday ?? historyStats.allTimeTasbihFull;
    const tasbihDhikrDisplay = isTodaySelected
      ? historyMember.tasbih?.todayDhikr ?? 0
      : selectedDayLog?.dhikrToday ?? historyStats.allTimeDhikr;
    const tasbihPts = isTodaySelected
      ? historyMember.tasbih?.todayTasbihFull ?? 0
      : selectedDayLog?.tasbihFullToday ?? 0;
    const dayTotalPts = cat1Score.points + tasbihPts;

    modalBody = (
      <Animated.View
        style={[
          styles.backdrop,
          { backgroundColor: theme.isDark ? '#0D131F' : '#FFF5F8', transform: [{ translateY: modalSlideY }] },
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
            {/* Top Member Bar (Stitch Member Calendar header) */}
            <View style={styles.calTopBar}>
              <TouchableOpacity
                onPress={() => setHistoryMemberId(null)}
                style={[
                  styles.backCircleBtn,
                  theme.isDark
                    ? { backgroundColor: theme.surfaceSoft, borderColor: theme.border }
                    : getGlassSurfaceStyle(theme, 'neuControl'),
                ]}
              >
                <Ionicons name="arrow-back" size={18} color={theme.inkPrimary} />
              </TouchableOpacity>
              <AvatarBadge
                emblemId={historyMember.emblemId}
                size={38}
                goldRing={historyStats.goldCrescentUnlocked || isAdminUser(historyMember.email, historyMember.isGuest)}
                seasonTierIndex={activeSeason?.tierIndex ?? 0}
                trialStartedAt={historyMember.avatarTrialStartedAt ?? historyMember.createdAt}
                nowMs={now.getTime()}
                allowAdminUnlock={isAdminUser(historyMember.email, historyMember.isGuest)}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.calMemberName, { color: theme.inkPrimary }]} numberOfLines={1}>
                  {historyMember.name || 'Member'}
                </Text>
                <Text style={[styles.calMemberMeta, { color: theme.textMuted }]}>
                  {memberIsOnline && (
                    <Text style={{ color: theme.isDark ? theme.primary : theme.success, fontWeight: '700' }}>
                      ● Online ·{' '}
                    </Text>
                  )}
                  Age {historyMember.age ?? '--'}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.replyChatPill, { backgroundColor: theme.primary }]}
                onPress={() => mentionInPublicChat(historyMember.name || 'Member')}
              >
                <Ionicons name="chatbubble-outline" size={13} color={theme.primaryText} />
                <Text style={[styles.replyChatPillText, { color: theme.primaryText }]}>Reply</Text>
              </TouchableOpacity>
            </View>

            {/* Full Scroll-Down Content */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 14, paddingBottom: 26 }}
            >
              {/* 1. Home Masjid + 3 Summary Stats + Collapsible Season Ranked */}
              <View
                style={[
                  styles.profileCard,
                  theme.isDark
                    ? { backgroundColor: theme.primaryLight, borderColor: theme.borderStrong }
                    : getGlassSurfaceStyle(theme, 'warmPearl'),
                ]}
              >
                <View style={styles.masjidHeaderRow}>
                  <View
                    style={[
                      styles.masjidIconBox,
                      theme.isDark
                        ? { backgroundColor: theme.primary }
                        : getGlassSurfaceStyle(theme, 'neuTile'),
                      !theme.isDark && { width: 44, height: 44, borderRadius: 14 },
                    ]}
                  >
                    <Ionicons
                      name="business-outline"
                      size={20}
                      color={theme.isDark ? '#FFFFFF' : theme.primary}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.masjidEyebrow, { color: theme.isDark ? theme.primary : theme.goldText }]}>
                      HOME MASJID
                    </Text>
                    <Text style={[styles.masjidTitle, { color: theme.inkPrimary }]} numberOfLines={1}>
                      {historyMasjid?.name || 'Community Masjid'}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 }}>
                      <Ionicons name="location-outline" size={12} color={theme.goldText} />
                      <Text style={{ fontSize: 11.5, color: theme.textMuted }} numberOfLines={1}>
                        {historyMasjid?.city || historyMember.cityName || 'Muzaffarpur, IN'}
                      </Text>
                    </View>
                  </View>
                  {!theme.isDark && (
                    <View
                      style={{
                        backgroundColor: theme.successContainer,
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 999,
                      }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.onSuccessContainer }}>
                        Active
                      </Text>
                    </View>
                  )}
                </View>

                {/* 3 Equal Summary Metric Tiles */}
                <View style={styles.summaryTilesRow}>
                  <View
                    style={[
                      styles.summaryTile,
                      theme.isDark
                        ? { backgroundColor: theme.surface, borderColor: theme.border }
                        : getGlassSurfaceStyle(theme, 'neuTile'),
                    ]}
                  >
                    <Text style={[styles.summaryVal, { color: theme.isDark ? theme.inkPrimary : theme.primary, fontVariant: ['tabular-nums'] }]}>
                      {historyStats.allTimePoints}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: theme.textMuted }]}>Total Pts</Text>
                  </View>
                  <View
                    style={[
                      styles.summaryTile,
                      theme.isDark
                        ? { backgroundColor: theme.surface, borderColor: theme.border }
                        : { backgroundColor: 'rgba(255, 217, 227, 0.78)', borderColor: 'rgba(142, 75, 99, 0.22)' },
                    ]}
                  >
                    <Text style={[styles.summaryVal, { color: theme.isDark ? theme.amber : '#3A061E', fontVariant: ['tabular-nums'] }]}>
                      {historyStats.currentStreak}d
                    </Text>
                    <Text style={[styles.summaryLbl, { color: theme.isDark ? theme.textMuted : theme.goldText }]} numberOfLines={1}>
                      Best {historyStats.bestStreak}d
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.summaryTile,
                      theme.isDark
                        ? { backgroundColor: theme.surface, borderColor: theme.border }
                        : getGlassSurfaceStyle(theme, 'neuTile'),
                    ]}
                  >
                    <Text style={[styles.summaryVal, { color: theme.isDark ? theme.inkPrimary : theme.purple, fontVariant: ['tabular-nums'] }]}>
                      {historyStats.totalPrayersLogged}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: theme.textMuted }]}>Prayers</Text>
                  </View>
                </View>

                {/* Collapsible Season Ranked Accordion */}
                <View style={[styles.seasonDivider, { borderTopColor: theme.border }]}>
                  <TouchableOpacity
                    style={[
                      styles.seasonToggleBtn,
                      theme.isDark
                        ? { backgroundColor: theme.surface, borderColor: theme.border }
                        : getGlassSurfaceStyle(theme, 'clear'),
                    ]}
                    onPress={() => setSeasonRankedOpen((v) => !v)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.seasonLeft}>
                      <View
                        style={[
                          styles.trophyBox,
                          { backgroundColor: theme.isDark ? theme.amberLight : theme.warmApricot },
                        ]}
                      >
                        <Ionicons name="trophy-outline" size={16} color={theme.isDark ? theme.amber : theme.goldText} />
                      </View>
                      <View>
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.inkPrimary }}>
                          Season Ranked
                        </Text>
                        <Text style={{ fontSize: 11, color: theme.textMuted }}>
                          {historySeasons.length} {historySeasons.length === 1 ? 'Season' : 'Seasons'} Participated · Latest:{' '}
                          <Text style={{ color: theme.isDark ? theme.primary : theme.goldText, fontWeight: '700' }}>
                            {activeSeason?.tierName || 'Bronze I'}
                          </Text>
                        </Text>
                      </View>
                    </View>
                    <Ionicons
                      name={seasonRankedOpen ? 'chevron-up' : 'chevron-down'}
                      size={17}
                      color={theme.textMuted}
                    />
                  </TouchableOpacity>

                  {seasonRankedOpen && (
                    <View
                      style={[
                        styles.seasonExpanded,
                        theme.isDark
                          ? { backgroundColor: theme.surface, borderColor: theme.border }
                          : getGlassSurfaceStyle(theme, 'clear'),
                      ]}
                    >
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                        {historySeasons.map((s) => {
                          const active = s.seasonNumber === activeSeason?.seasonNumber;
                          return (
                            <TouchableOpacity
                              key={s.seasonNumber}
                              onPress={() => setSelectedSeasonNum(s.seasonNumber)}
                              style={[
                                styles.seasonPill,
                                {
                                  backgroundColor: active
                                    ? theme.primary
                                    : theme.surfaceSoft,
                                  borderColor: active
                                    ? theme.primary
                                    : theme.border,
                                  borderRadius: 999,
                                },
                              ]}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '700', color: active ? theme.primaryText : theme.inkPrimary }}>
                                Season {s.seasonNumber}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                      {activeSeason && (
                        <View
                          style={[
                            styles.seasonDetailRow,
                            theme.isDark
                              ? { backgroundColor: theme.surfaceSoft, borderColor: theme.border }
                              : getGlassSurfaceStyle(theme, 'neuTile'),
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.inkPrimary }}>
                              Season {activeSeason.seasonNumber} · {activeSeason.tierName}
                            </Text>
                            <Text style={{ fontSize: 11, color: theme.textMuted }}>
                              {activeSeason.seasonLabel} · ★ {activeSeason.totalStars} Stars earned
                            </Text>
                          </View>
                          <View
                              style={[
                              styles.tierPill,
                              {
                                backgroundColor: theme.isDark ? theme.primaryLight : '#FFD9E3',
                                borderColor: theme.isDark ? theme.borderStrong : 'rgba(142, 75, 99, 0.22)',
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 4,
                              },
                            ]}
                          >
                            <RankTierBadge tierIndex={activeSeason.tierIndex} size={16} showAura={false} />
                            <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.isDark ? theme.primaryDark : '#3A061E' }}>
                              {activeSeason.tierName}
                            </Text>
                          </View>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              </View>

              {/* 2. Monthly Calendar Card */}
              <View
                style={[
                  styles.calCard,
                  theme.isDark
                    ? { backgroundColor: theme.surface, borderColor: theme.border }
                    : getGlassSurfaceStyle(theme, 'warmPearl'),
                ]}
              >
                <View style={styles.calHeaderRow}>
                  <View>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: theme.inkPrimary }}>
                      {monthLongTitle}
                    </Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted }}>
                      {hijriSubtitle}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: '700',
                      color: theme.isDark ? theme.primary : theme.goldText,
                      flexShrink: 1,
                      textAlign: 'right',
                    }}
                  >
                    Tap any date to inspect
                  </Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginVertical: 10 }}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {MONTH_LABELS.map((mLbl, idx) => {
                    const selected = calMonth === idx;
                    return (
                      <TouchableOpacity
                        key={mLbl}
                        style={[
                          styles.monthChip,
                          theme.isDark
                            ? {
                                backgroundColor: selected ? theme.primary : theme.surfaceSoft,
                                borderColor: selected ? theme.primary : theme.border,
                              }
                            : selected
                              ? {
                                  backgroundColor: theme.isDark ? theme.inkPrimary : theme.primary,
                                  borderColor: theme.isDark ? theme.inkPrimary : theme.primary,
                                  borderRadius: 999,
                                }
                              : [getGlassSurfaceStyle(theme, 'neuControl'), { borderRadius: 999 }],
                        ]}
                        onPress={() => {
                          setCalMonth(idx);
                          const defaultDay = idx === now.getMonth() ? String(now.getDate()).padStart(2, '0') : '01';
                          setCalDateKey(`${historyYear}-${String(idx + 1).padStart(2, '0')}-${defaultDay}`);
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: selected ? theme.primaryText : theme.inkPrimary }}>
                          {mLbl}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* Weekday Headers */}
                <View style={styles.weekRow}>
                  {WEEKDAY_HEADERS.map((w) => (
                    <Text key={w} style={[styles.weekdayLbl, { color: theme.textMuted }]}>
                      {w}
                    </Text>
                  ))}
                </View>

                {/* 7-Column Calendar Rows */}
                <View style={{ gap: 5, marginTop: 6 }}>
                  {calendarWeeks.map((week, wIdx) => (
                    <View key={`w-${wIdx}`} style={styles.weekRow}>
                      {week.map((day, dIdx) => {
                        if (!day) return <View key={`e-${wIdx}-${dIdx}`} style={styles.calCellEmpty} />;
                        const key = `${historyYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                        const log = historyMember.logs?.[key];
                        const sc = scoreDailyLog(log);
                        const dayStatus = classifyCalendarDayStatus(log);
                        const calColors = getCalendarDayColors(dayStatus, theme.isDark);
                        const isSel = key === calDateKey;
                        const isToday = key === todayKey;

                        let cellBg = theme.isDark ? theme.surfaceSoft : 'rgba(255,255,255,0.52)';
                        let cellBorder = theme.border;
                        let cellText = theme.inkPrimary;
                        let cellSubText = sc.prayersDone > 0 ? theme.inkPrimary : theme.textMuted;
                        if (dayStatus === 'full_jamaat' || dayStatus === 'qaza' || dayStatus === 'partial_jamaat') {
                          cellBg = calColors.bg || cellBg;
                          cellBorder = calColors.border || cellBorder;
                          cellText = calColors.text || cellText;
                          cellSubText = calColors.subText || cellSubText;
                        } else if (dayStatus === 'missed') {
                          cellBg = theme.dangerLight;
                          cellBorder = theme.dangerBorder;
                          if (!theme.isDark) {
                            cellText = '#93000A';
                            cellSubText = '#93000A';
                          }
                        }

                        if (!theme.isDark && isSel) {
                          cellBg = theme.primary;
                          cellBorder = theme.primary;
                          cellText = '#FFFFFF';
                          cellSubText = '#FFE4E9';
                        } else if (
                          !theme.isDark &&
                          isToday &&
                          dayStatus !== 'full_jamaat' &&
                          dayStatus !== 'qaza' &&
                          dayStatus !== 'partial_jamaat' &&
                          dayStatus !== 'missed'
                        ) {
                          cellBg = theme.secondary95;
                          cellBorder = 'rgba(184, 59, 102, 0.35)';
                          cellText = theme.primary;
                        }

                        return (
                          <TouchableOpacity
                            key={key}
                            onPress={() => setCalDateKey(key)}
                            style={[
                              styles.calCell,
                              {
                                backgroundColor: cellBg,
                                borderColor: isSel
                                  ? theme.primary
                                  : isToday
                                    ? theme.isDark
                                      ? theme.textMuted
                                      : theme.primary
                                    : cellBorder,
                                borderWidth: isSel ? 1.8 : 1,
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 11.5, fontWeight: '800', color: cellText, fontVariant: ['tabular-nums'] }}>
                              {day}
                            </Text>
                            <Text style={{ fontSize: 8.5, fontWeight: '700', color: cellSubText, fontVariant: ['tabular-nums'] }}>
                              {sc.prayersDone > 0 ? `${sc.prayersDone}/5` : '·'}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ))}
                </View>

                {/* Color Legend */}
                <View style={styles.legendRow}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: theme.isDark ? '#475569' : theme.primary }]} />
                    <Text style={[styles.legendTxt, { color: theme.textMuted }]}>5/5 Jamaat</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: theme.isDark ? '#CBD5E1' : theme.success }]} />
                    <Text style={[styles.legendTxt, { color: theme.textMuted }]}>Jamaat</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: theme.isDark ? '#EAB308' : theme.goldText }]} />
                    <Text style={[styles.legendTxt, { color: theme.textMuted }]}>Qaza / Today</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: theme.isDark ? '#EF4444' : theme.danger }]} />
                    <Text style={[styles.legendTxt, { color: theme.textMuted }]}>Missed</Text>
                  </View>
                </View>
              </View>

              {/* 3. Scroll-Down Category Breakdown */}
              <View style={styles.breakdownHeader}>
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.inkPrimary }}>
                  {calDateKey} {isTodaySelected ? '(Today) ' : ''}· Category Breakdown
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.isDark ? theme.primary : theme.goldText, fontVariant: ['tabular-nums'] }}>
                  {dayTotalPts} pts total
                </Text>
              </View>

              {/* Category 1 · Daily Namaz (pure 5-prayer ledger) */}
              <View
                style={[
                  styles.catCard,
                  theme.isDark
                    ? { backgroundColor: theme.surface, borderColor: theme.border }
                    : getGlassSurfaceStyle(theme, 'warmPearl'),
                ]}
              >
                <View style={styles.catCardHeader}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.inkPrimary }}>
                    Category 1 · Daily Namaz
                  </Text>
                  <View style={[styles.catBadge, { backgroundColor: theme.isDark ? theme.primaryLight : 'rgba(184, 59, 102, 0.12)' }]}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.isDark ? theme.primaryDark : theme.primary }}>
                      +{cat1Score.prayerPoints} pts
                    </Text>
                  </View>
                </View>
                <View style={styles.cat5Grid}>
                  {PRAYER_ORDER.map((p) => {
                    const st = selectedDayLog?.prayers?.[p];
                    const ptsLbl = st === 'prayed' ? '+10 pts' : st === 'qaza' ? '+5 pts' : st === 'missed' ? 'Missed' : '0 pts';
                    const boxBg =
                      st === 'prayed'
                        ? theme.isDark
                          ? theme.primaryLight
                          : theme.successContainer
                        : st === 'qaza'
                          ? theme.isDark
                            ? theme.amberLight
                            : theme.warmApricot
                          : st === 'missed'
                            ? theme.dangerLight
                            : theme.isDark
                              ? theme.surfaceSoft
                              : 'rgba(255,255,255,0.52)';
                    const boxBorder =
                      st === 'prayed'
                        ? theme.isDark
                          ? theme.borderStrong
                          : 'rgba(31, 110, 76, 0.24)'
                        : st === 'qaza'
                          ? theme.amberBorder
                          : st === 'missed'
                            ? theme.dangerBorder
                            : theme.border;
                    const lblColor =
                      st === 'prayed'
                        ? theme.isDark
                          ? theme.primaryDark
                          : theme.onSuccessContainer
                        : st === 'qaza'
                          ? theme.isDark
                            ? theme.amber
                            : theme.goldText
                          : st === 'missed'
                            ? theme.danger
                            : theme.textSecondary;
                    return (
                      <View key={p} style={[styles.catPrayerTile, { backgroundColor: boxBg, borderColor: boxBorder }]}>
                        <Text
                          style={{ fontSize: 10.5, fontWeight: '800', color: lblColor }}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.8}
                        >
                          {PRAYER_META[p].label.replace(' (Zohar)', '')}
                        </Text>
                        <Text style={{ fontSize: 9.5, fontWeight: '700', color: lblColor, marginTop: 2 }}>
                          {ptsLbl}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* Category 2 · Daily Challenges & Jummah Ledger */}
              <View
                style={[
                  styles.catCard,
                  theme.isDark
                    ? { backgroundColor: theme.surface, borderColor: theme.border }
                    : getGlassSurfaceStyle(theme, 'warmPearl'),
                ]}
              >
                <View style={styles.catCardHeader}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.isDark ? theme.purple : theme.inkPrimary }}>
                    {isCalFriday || cat1Score.fridaySurahCompleted
                      ? 'Category 2 · Challenges & Jummah'
                      : 'Category 2 · Daily Challenges'}
                  </Text>
                  <View style={[styles.catBadge, { backgroundColor: theme.isDark ? theme.purpleLight : '#FFD7F4' }]}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.isDark ? theme.purple : '#370335' }}>
                      {dayCompletedChallengeIds.length}/{dayChallenges.length} · +{cat2TotalPts} pts
                    </Text>
                  </View>
                </View>
                <View style={styles.cat2Grid}>
                  {dayChallenges.map((ch) => {
                    const done = dayCompletedChallengeIds.includes(ch.id);
                    const shortTitle = ch.title
                      .replace(' at Your Masjid or Musalla', '')
                      .replace(' Before Sleep', '')
                      .replace(' for Your Parents', '')
                      .replace(' Upon the Prophet ﷺ', '');
                    return (
                      <View
                        key={ch.id}
                        style={[
                          styles.catSubTile,
                          {
                            backgroundColor: done
                              ? theme.isDark
                                ? theme.primaryLight
                                : theme.successContainer
                              : theme.isDark
                                ? theme.surfaceSoft
                                : 'rgba(255,255,255,0.52)',
                            borderColor: done
                              ? theme.isDark
                                ? theme.borderStrong
                                : 'rgba(31, 110, 76, 0.24)'
                              : theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: done ? (theme.isDark ? theme.primaryDark : theme.onSuccessContainer) : theme.textMuted,
                            textAlign: 'center',
                          }}
                          numberOfLines={1}
                        >
                          {shortTitle}
                        </Text>
                        <Text
                          style={{
                            fontSize: 10.5,
                            fontWeight: '800',
                            color: done ? (theme.isDark ? theme.primary : theme.onSuccessContainer) : theme.textMuted,
                            textAlign: 'center',
                            marginTop: 2,
                          }}
                        >
                          {done ? `+${ch.points} pts ✓` : `0/${ch.points} pts`}
                        </Text>
                      </View>
                    );
                  })}
                </View>
                {(isCalFriday || cat1Score.fridaySurahCompleted) && (
                  <View
                    style={[
                      styles.catSubTile,
                      {
                        marginTop: 8,
                        backgroundColor: cat1Score.fridaySurahCompleted
                          ? theme.isDark
                            ? theme.amberLight
                            : theme.warmApricot
                          : theme.isDark
                            ? theme.surfaceSoft
                            : 'rgba(255,255,255,0.52)',
                        borderColor: cat1Score.fridaySurahCompleted
                          ? theme.amberBorder
                          : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '800',
                        color: cat1Score.fridaySurahCompleted ? (theme.isDark ? theme.amber : theme.goldText) : theme.textMuted,
                        textAlign: 'center',
                      }}
                    >
                      📖 Jummah {selectedDayLog?.fridaySurahName || getFridayRecommendedSurah(calDateObj).englishName} ·{' '}
                      {cat1Score.fridaySurahCompleted ? '+10 pts ✓' : '0/10 pts'}
                    </Text>
                  </View>
                )}
              </View>

              {/* Category 3 · Tasbih & Reflection */}
              <View
                style={[
                  styles.catCard,
                  theme.isDark
                    ? { backgroundColor: theme.surface, borderColor: theme.border }
                    : getGlassSurfaceStyle(theme, 'warmPearl'),
                ]}
              >
                <View style={styles.catCardHeader}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.isDark ? theme.amber : theme.goldText }}>
                    Category 3 · Tasbih & Reflection
                  </Text>
                  <View style={[styles.catBadge, { backgroundColor: theme.isDark ? theme.amberLight : '#FFD9E3' }]}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.isDark ? theme.amber : '#3A061E' }}>
                      +{tasbihPts} pts
                    </Text>
                  </View>
                </View>
                <View style={styles.cat3Stack}>
                  <View
                    style={[
                      styles.cat3Tile,
                      theme.isDark
                        ? { backgroundColor: theme.surfaceSoft, borderColor: theme.border }
                        : getGlassSurfaceStyle(theme, 'clear'),
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>Tasbih & Dhikr</Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.inkPrimary, marginTop: 2 }}>
                      {tasbihCyclesDisplay} full ({tasbihDhikrDisplay} dhikr)
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.cat3Tile,
                      theme.isDark
                        ? { backgroundColor: theme.surfaceSoft, borderColor: theme.border }
                        : getGlassSurfaceStyle(theme, 'clear'),
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>Daily Mood & Reflection</Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: dayReflection ? theme.inkPrimary : theme.textMuted, marginTop: 2 }}>
                      {dayReflection
                        ? `${dayReflection.mood}${dayReflection.gratitude ? ` · ${dayReflection.gratitude}` : ''}`
                        : 'Not logged'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.cat3Tile,
                      theme.isDark
                        ? { backgroundColor: theme.surfaceSoft, borderColor: theme.border }
                        : getGlassSurfaceStyle(theme, 'clear'),
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>Season Tier & Stars</Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.inkPrimary, marginTop: 2 }}>
                      {activeSeason ? `${activeSeason.tierName} · ★ ${activeSeason.totalStars}` : 'Bronze I · ★ 0'}
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Animated.View>
    );
  } else {
    const Wrapper = Platform.OS === 'ios' ? KeyboardAvoidingView : View;
    const wrapperProps =
      Platform.OS === 'ios'
        ? { behavior: 'padding' as const, style: styles.backdrop }
        : { style: styles.backdrop };

    modalBody = (
      <Animated.View
        style={[
          styles.backdrop,
          { backgroundColor: theme.isDark ? '#0D131F' : '#FFF5F8', transform: [{ translateY: modalSlideY }] },
        ]}
      >
      <AmbientAuraBackdrop isDark={theme.isDark} />
      <Wrapper {...wrapperProps}>
        <View
          style={[
            styles.sheet,
            {
              paddingTop: Math.max(insets.top, 14) + 6,
              paddingBottom: isKbOpen ? 6 : Math.max(insets.bottom, 10),
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              onPress={handleCloseModal}
              style={[
                styles.backCircleBtn,
                theme.isDark
                  ? { backgroundColor: theme.surfaceSoft, borderColor: theme.border }
                  : getGlassSurfaceStyle(theme, 'neuControl'),
              ]}
            >
              <Ionicons name="arrow-back" size={18} color={theme.inkPrimary} />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.title, { color: theme.inkPrimary }]}>Community</Text>
              <Text style={[styles.subtitle, { color: theme.isDark ? theme.primary : theme.success }]} numberOfLines={1}>
                ● {onlineCount} online · {community.length} members · Tap member for Calendar
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setSettingsOpen((s) => !s)}
              style={[
                styles.backCircleBtn,
                theme.isDark
                  ? { backgroundColor: 'transparent', borderColor: 'transparent' }
                  : getGlassSurfaceStyle(theme, 'neuControl'),
              ]}
            >
              <Ionicons name="settings-outline" size={18} color={theme.inkPrimary} />
            </TouchableOpacity>
          </View>

          {settingsOpen && (
            <View style={[styles.settingsPanel, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => updateProfile({ chatHapticsEnabled: !(profile.chatHapticsEnabled ?? true) })}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
                  Chat Haptics: {(profile.chatHapticsEnabled ?? true) ? 'ON' : 'OFF'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={async () => {
                  await clearChatForMe();
                  setSettingsOpen(false);
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.danger }}>
                  Clear Chat (Only Me)
                </Text>
              </TouchableOpacity>
              {blockedSenderIds.length > 0 && (
                <TouchableOpacity
                  style={styles.settingRow}
                  onPress={() => {
                    setBlockedSenderIds([]);
                    AsyncStorage.removeItem('@noorflow_blocked_senders_v1').catch(() => {});
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.primary }}>
                    Unhide Blocked Users ({blockedSenderIds.length})
                  </Text>
                </TouchableOpacity>
              )}
              <View style={styles.settingRow}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primaryDark }}>
                  🕒 Auto-Delete: Every {CHAT_RETENTION_DAYS} days (Public Chat)
                </Text>
              </View>
            </View>
          )}

          {/* Sub-tabs with Counts — Frosted pill track & active capsule */}
          <View
            style={[
              styles.segmentWrap,
              theme.isDark
                ? { backgroundColor: 'rgba(255,255,255,0.08)', borderColor: theme.border }
                : getGlassSurfaceStyle(theme, 'clear'),
              { borderRadius: 999 },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                { borderRadius: 999 },
                subTab === 'chat' &&
                  (theme.isDark
                    ? {
                        backgroundColor: theme.emeraldTint,
                        borderColor: '#FFFFFF',
                        borderWidth: 1.5,
                        shadowColor: '#64748B',
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: 0.16,
                        shadowRadius: 16,
                      }
                    : getGlassSurfaceStyle(theme, 'neuControl')),
              ]}
              onPress={() => setSubTab('chat')}
            >
              <Ionicons
                name="chatbubbles-outline"
                size={15}
                color={subTab === 'chat' ? (theme.isDark ? theme.emeraldDeep : theme.primary) : theme.textSecondary}
              />
              <Text
                style={[
                  styles.segmentText,
                  {
                    color:
                      subTab === 'chat'
                        ? theme.isDark
                          ? theme.emeraldDeep
                          : theme.primary
                        : theme.textSecondary,
                  },
                ]}
              >
                Public Chat
              </Text>
              <View
                style={[
                  styles.tabCountBadge,
                  {
                    backgroundColor:
                      subTab === 'chat'
                        ? theme.isDark
                          ? 'rgba(255,255,255,0.58)'
                          : theme.secondary95
                        : theme.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 10.5,
                    fontWeight: '800',
                    color:
                      subTab === 'chat'
                        ? theme.isDark
                          ? theme.emeraldDeep
                          : theme.primary
                        : theme.text,
                  }}
                >
                  {totalPublicMessagesCount}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segmentBtn,
                { borderRadius: 999 },
                subTab === 'members' &&
                  (theme.isDark
                    ? {
                        backgroundColor: theme.emeraldTint,
                        borderColor: '#FFFFFF',
                        borderWidth: 1.5,
                        shadowColor: '#64748B',
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: 0.16,
                        shadowRadius: 16,
                      }
                    : getGlassSurfaceStyle(theme, 'neuControl')),
              ]}
              onPress={() => setSubTab('members')}
            >
              <Ionicons
                name="people-outline"
                size={15}
                color={subTab === 'members' ? (theme.isDark ? theme.emeraldDeep : theme.primary) : theme.textSecondary}
              />
              <Text
                style={[
                  styles.segmentText,
                  {
                    color:
                      subTab === 'members'
                        ? theme.isDark
                          ? theme.emeraldDeep
                          : theme.primary
                        : theme.textSecondary,
                  },
                ]}
              >
                Members
              </Text>
              <View
                style={[
                  styles.tabCountBadge,
                  {
                    backgroundColor:
                      subTab === 'members'
                        ? theme.isDark
                          ? 'rgba(255,255,255,0.58)'
                          : theme.secondary95
                        : theme.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 10.5,
                    fontWeight: '800',
                    color:
                      subTab === 'members'
                        ? theme.isDark
                          ? theme.emeraldDeep
                          : theme.primary
                        : theme.text,
                  }}
                >
                  {community.length}
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Search */}
          <View
            style={[
              styles.searchBox,
              theme.isDark
                ? { backgroundColor: theme.surfaceSoft, borderColor: theme.border }
                : getGlassSurfaceStyle(theme, 'warmPearl'),
              { borderRadius: 999, paddingHorizontal: 14 },
            ]}
          >
            <Ionicons name="search-outline" size={16} color={theme.textMuted} />
            <TextInput
              style={{
                flex: 1,
                fontSize: 13.5,
                fontWeight: '600',
                color: theme.inkPrimary,
                paddingVertical: 8,
                textAlignVertical: 'center',
                includeFontPadding: false,
              }}
              selectionColor={theme.inkPrimary}
              placeholder={subTab === 'chat' ? 'Search messages or members...' : `Search ${community.length} members...`}
              placeholderTextColor={theme.textMuted}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {subTab === 'chat' ? (
            <>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  alignSelf: 'center',
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: theme.surfaceSoft,
                  borderWidth: 1,
                  borderColor: theme.border,
                  marginBottom: 4,
                }}
              >
                <Ionicons name="time-outline" size={12} color={theme.primary} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                  Messages auto-delete after {CHAT_RETENTION_DAYS} days
                </Text>
              </View>

              {isGuest && (
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 12,
                    backgroundColor: theme.amberLight,
                    borderWidth: 1,
                    borderColor: theme.amberBorder,
                    marginBottom: 6,
                  }}
                  onPress={() => {
                    void signInWithGoogleAccount().catch(() => {});
                  }}
                  activeOpacity={0.82}
                >
                  <Text style={{ flex: 1, fontSize: 11.5, fontWeight: '700', color: theme.amber }}>
                    Guest Mode · Login with Google to sync & chat live with community
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.primaryDark }}>
                    Login →
                  </Text>
                </TouchableOpacity>
              )}

              <FlatList
                ref={chatListRef}
                data={reversedMessages}
                inverted={reversedMessages.length > 0}
                keyExtractor={(item) => item.id}
                renderItem={renderChatItem}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                initialNumToRender={initialChatNumToRender}
                maxToRenderPerBatch={10}
                updateCellsBatchingPeriod={30}
                windowSize={7}
                style={styles.chatList}
                contentContainerStyle={{ gap: 10, paddingVertical: 8, paddingHorizontal: 3 }}
                showsVerticalScrollIndicator={false}
                onScrollToIndexFailed={(info) => {
                  chatListRef.current?.scrollToOffset({
                    offset: Math.max(0, info.averageItemLength * info.index),
                    animated: false,
                  });
                  requestAnimationFrame(() => {
                    if (info.index < reversedCountRef.current) {
                      chatListRef.current?.scrollToIndex({
                        index: info.index,
                        viewPosition: 0.78,
                        animated: false,
                      });
                    }
                  });
                }}
                onScrollBeginDrag={() => {
                  userDraggingChatRef.current = true;
                }}
                onScrollEndDrag={() => {
                  userDraggingChatRef.current = false;
                }}
                onMomentumScrollEnd={() => {
                  userDraggingChatRef.current = false;
                }}
                onScroll={(e) => {
                  if (!userDraggingChatRef.current && Date.now() - lastChatResizeAtRef.current < 320) {
                    return;
                  }
                  // In an inverted FlatList, offset <= 72 is the bottom (newest messages)
                  isNearBottomRef.current = e.nativeEvent.contentOffset.y <= 72;
                }}
                scrollEventThrottle={100}
                onLayout={(e) => {
                  const nextH = e.nativeEvent.layout.height;
                  if (Math.abs(nextH - chatLayoutHRef.current) > 2) {
                    chatLayoutHRef.current = nextH;
                    lastChatResizeAtRef.current = Date.now();
                    if (!initialUnreadAnchoredRef.current && reversedMessages.length > 0) {
                      initialUnreadAnchoredRef.current = true;
                      if (unreadAnchorIndex > 4) {
                        isNearBottomRef.current = false;
                        requestAnimationFrame(() => {
                          chatListRef.current?.scrollToIndex({
                            index: unreadAnchorIndex,
                            viewPosition: 0.78,
                            animated: false,
                          });
                        });
                        return;
                      }
                    }
                    if (isNearBottomRef.current && reversedMessages.length > 0) {
                      requestAnimationFrame(() => scrollToBottom(false));
                    }
                  }
                }}
                onContentSizeChange={() => {
                  if (!initialUnreadAnchoredRef.current && reversedMessages.length > 0) {
                    initialUnreadAnchoredRef.current = true;
                    if (unreadAnchorIndex > 4) {
                      isNearBottomRef.current = false;
                      chatListRef.current?.scrollToIndex({
                        index: unreadAnchorIndex,
                        viewPosition: 0.78,
                        animated: false,
                      });
                      return;
                    }
                  }
                  if (isNearBottomRef.current && reversedMessages.length > 0) {
                    scrollToBottom(false);
                  }
                }}
                ListEmptyComponent={
                  <View style={[styles.emptyBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>
                      Assalamu Alaikum!
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.textMuted, textAlign: 'center', marginTop: 4 }}>
                      Start a conversation with the community. Tap a chip below or type your message.
                    </Text>
                  </View>
                }
              />

              {typingNames.length > 0 && (
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.primary, paddingVertical: 3 }}>
                  {typingNames.slice(0, 2).join(', ')} {typingNames.length === 1 ? 'is' : 'are'} typing...
                </Text>
              )}

              {/* Docked Message Options Bar (always visible above composer without scrolling) */}
              {activeActionMsg && (
                <View
                  style={[
                    styles.msgActionBar,
                    { backgroundColor: theme.surfaceOpaque, borderColor: theme.borderStrong },
                  ]}
                >
                  <View style={styles.msgActionBarTop}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      <Ionicons name="chatbubble-ellipses-outline" size={14} color={theme.primary} />
                      <Text
                        style={{ fontSize: 11.5, fontWeight: '700', color: theme.textSecondary, flex: 1 }}
                        numberOfLines={1}
                      >
                        {activeActionSenderName}:{' '}
                        {activeActionMsg.text
                          ? activeActionMsg.text
                          : activeActionMsg.audioDataUrl
                            ? '🎤 Voice message'
                            : '📷 Photo'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setActiveMsgId(null)}
                      hitSlop={10}
                      style={styles.msgActionBarClose}
                    >
                      <Ionicons name="close" size={16} color={theme.textMuted} />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.msgActionBarPills}>
                    <TouchableOpacity
                      style={[
                        styles.msgActionPill,
                        { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                      ]}
                      onPress={() => handleReplyMsg(activeActionMsg, activeActionSenderName)}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primary }}>
                        ↩ Reply
                      </Text>
                    </TouchableOpacity>
                    {activeActionIsMe && activeActionMsg.text ? (
                      <TouchableOpacity
                        style={[
                          styles.msgActionPill,
                          { backgroundColor: theme.amberLight, borderColor: theme.amberBorder },
                        ]}
                        onPress={() => handleEditMsg(activeActionMsg)}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: theme.amber }}>
                          ✎ Edit
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {activeActionIsMe ? (
                      <TouchableOpacity
                        style={[
                          styles.msgActionPill,
                          {
                            backgroundColor: theme.primaryLight,
                            borderColor: theme.borderStrong,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                          },
                        ]}
                        onPress={() => handleOpenInfo(activeActionMsg)}
                      >
                        <Ionicons name="information-circle-outline" size={14} color={theme.primaryDark} />
                        <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primaryDark }}>
                          Info
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {!activeActionIsMe ? (
                      <>
                        <TouchableOpacity
                          style={[
                            styles.msgActionPill,
                            {
                              backgroundColor: theme.dangerLight,
                              borderColor: theme.dangerBorder,
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 4,
                            },
                          ]}
                          onPress={() => handleReportMsg(activeActionMsg, activeActionSenderName)}
                        >
                          <Ionicons name="flag-outline" size={14} color={theme.danger} />
                          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.danger }}>
                            Report
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.msgActionPill,
                            {
                              backgroundColor: theme.surfaceSoft,
                              borderColor: theme.border,
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 4,
                            },
                          ]}
                          onPress={() =>
                            handleBlockSenderLocally(
                              activeActionMsg.senderId,
                              activeActionSenderName
                            )
                          }
                        >
                          <Ionicons name="eye-off-outline" size={14} color={theme.textSecondary} />
                          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSecondary }}>
                            Hide User
                          </Text>
                        </TouchableOpacity>
                      </>
                    ) : null}

                  </View>
                </View>
              )}

              {/* Quick Chips (hide when keyboard is open so message area stays spacious like WhatsApp) */}
              {!isKbOpen && !isRecordingVoice && !activeActionMsg && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ maxHeight: 34, marginBottom: 6 }}
                  contentContainerStyle={{ gap: 6, alignItems: 'center' }}
                >
                  {QUICK_CHIPS.map((c) => (
                    <TouchableOpacity
                      key={c}
                      style={[
                        styles.chipBtn,
                        theme.isDark
                          ? { backgroundColor: theme.primaryLight, borderColor: theme.borderStrong }
                          : getGlassSurfaceStyle(theme, 'neuControl'),
                      ]}
                      onPress={() => handleSend(c)}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: theme.isDark ? theme.primaryDark : theme.text }}>
                        {c}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              {/* Emoji Picker Bar */}
              {emojiBarOpen && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ maxHeight: 42, marginBottom: 6 }}
                  contentContainerStyle={[
                    styles.emojiBar,
                    { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                  ]}
                >
                  {QUICK_EMOJIS.map((em) => (
                    <TouchableOpacity
                      key={em}
                      delayPressIn={0}
                      onPress={() => handleDraftChange(`${draftRef.current}${em}`)}
                      style={{ paddingHorizontal: 6 }}
                    >
                      <Text style={{ fontSize: 20 }}>{em}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              {/* Reply / Edit Preview */}
              {(replyingTo || editingMsg) && (
                <View style={[styles.previewBanner, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
                  {replyingTo && (
                    <View style={styles.previewRow}>
                      <Text style={{ fontSize: 12, color: theme.primary, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                        Replying to {replyingTo.senderName}: {replyingTo.text || '📷 Photo'}
                      </Text>
                      <TouchableOpacity onPress={() => setReplyingTo(null)}>
                        <Ionicons name="close" size={16} color={theme.textMuted} />
                      </TouchableOpacity>
                    </View>
                  )}
                  {editingMsg && (
                    <View style={styles.previewRow}>
                      <Text style={{ fontSize: 12, color: theme.amber, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                        Editing: {editingMsg.text}
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setEditingMsg(null);
                          draftRef.current = '';
                          setDraft('');
                        }}
                      >
                        <Ionicons name="close" size={16} color={theme.textMuted} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {voiceToast && (
                <View
                  style={{
                    alignSelf: 'center',
                    backgroundColor: theme.isDark ? '#1E293B' : 'rgba(58, 45, 48, 0.94)',
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    marginBottom: 6,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.isDark ? '#FEF3C7' : '#FFECEF' }}>
                    {voiceToast}
                  </Text>
                </View>
              )}

              {/* Input / Voice Recording / Mute Banner */}
              {myModeration.isMutedInChat && !isAdmin ? (
                <View
                  style={{
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: theme.dangerBorder,
                    backgroundColor: theme.dangerLight,
                    padding: 12,
                    gap: 6,
                    marginTop: 4,
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.danger }}>
                    🔇 Chat Muted ({formatModerationRemaining(myModeration.until, now.getTime())})
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textSecondary }}>
                    {myModeration.reason}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                    {ADMIN_WHATSAPP_CONTACTS.map((contact) => (
                      <TouchableOpacity
                        key={contact.e164}
                        style={{
                          flex: 1,
                          backgroundColor: theme.isDark ? '#475569' : theme.primary,
                          borderRadius: 10,
                          paddingVertical: 8,
                          paddingHorizontal: 10,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 5,
                        }}
                        onPress={() => {
                          const info = {
                            name: profile.name,
                            email: profile.email,
                            uid: profile.id,
                            status: 'muted',
                            reason: myModeration.reason,
                          };
                          const nativeUri = buildAdminWhatsAppAppUri(info, contact.e164);
                          const webUrl = buildAdminWhatsAppUrl(info, contact.e164);
                          void Linking.openURL(nativeUri).catch(() =>
                            Linking.openURL(webUrl).catch(() => {})
                          );
                        }}
                      >
                        <Ionicons name="logo-whatsapp" size={14} color="#FFF" />
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFF' }}>
                          {contact.local}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ) : isRecordingVoice ? (
                <View style={[styles.inputRow, { borderTopColor: theme.border }]}>
                  <TouchableOpacity
                    style={[styles.plusBtn, { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }]}
                    onPress={handleCancelVoice}
                  >
                    <Ionicons name="trash-outline" size={19} color="#DC2626" />
                  </TouchableOpacity>
                  <View
                    style={[
                      styles.recordingBar,
                      { backgroundColor: theme.surfaceSoft, borderColor: '#FCA5A5' },
                    ]}
                  >
                    <Animated.View style={[styles.recordingDot, { opacity: recPulseAnim }]} />
                    <Text style={[styles.recordingTimerTxt, { color: theme.text }]}>
                      {formatVoiceDuration(recordingSec)}
                    </Text>
                    <Text style={[styles.recordingHintTxt, { color: theme.textMuted }]} numberOfLines={1}>
                      Recording voice message...
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.sendBtn, { backgroundColor: theme.primary }]}
                    onPress={handleStopAndSendVoice}
                  >
                    <Ionicons name="send" size={17} color={theme.primaryText} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={[styles.inputRow, { borderTopColor: 'transparent' }]}>
                  <View
                    style={[
                      {
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        borderRadius: 26,
                        paddingHorizontal: 6,
                        paddingVertical: 4,
                        gap: 4,
                      },
                      theme.isDark
                        ? { backgroundColor: theme.surfaceSoft, borderColor: theme.border, borderWidth: 1 }
                        : {
                            backgroundColor: 'rgba(255, 236, 239, 0.72)',
                            borderColor: 'rgba(255, 255, 255, 0.88)',
                            borderWidth: 1,
                          },
                    ]}
                  >
                    <TouchableOpacity
                      style={[
                        styles.plusBtn,
                        { backgroundColor: 'transparent', borderColor: 'transparent', width: 34, height: 34 },
                      ]}
                      delayPressIn={0}
                      onPress={() => setEmojiBarOpen((o) => !o)}
                    >
                      <Ionicons name="happy-outline" size={20} color={theme.isDark ? theme.amber : theme.primary} />
                    </TouchableOpacity>
                    <TextInput
                      ref={chatInputRef}
                      style={[
                        styles.input,
                        {
                          backgroundColor: 'transparent',
                          color: theme.inkPrimary,
                          borderColor: 'transparent',
                          borderWidth: 0,
                          paddingHorizontal: 4,
                          minHeight: 36,
                        },
                      ]}
                      multiline
                      textAlignVertical="center"
                      selectionColor={theme.primary}
                      placeholder={editingMsg ? 'Edit message...' : 'Message community...'}
                      placeholderTextColor={theme.textMuted}
                      value={draft}
                      onFocus={() => {
                        isKbOpenRef.current = true;
                        setIsKbOpen(true);
                        if (isNearBottomRef.current) {
                          requestAnimationFrame(() => scrollToBottom(false));
                        }
                      }}
                      onChangeText={handleDraftChange}
                    />
                    <TouchableOpacity
                      style={[
                        styles.plusBtn,
                        { backgroundColor: 'transparent', borderColor: 'transparent', width: 34, height: 34 },
                      ]}
                      delayPressIn={0}
                      activeOpacity={0.75}
                      onPress={handleStartVoice}
                    >
                      <Ionicons name="mic-outline" size={20} color={theme.isDark ? theme.inkPrimary : theme.primary} />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.sendBtn,
                      theme.isDark
                        ? {
                            backgroundColor: theme.primary,
                            opacity: draft.trim().length > 0 || editingMsg ? 1 : 0.65,
                          }
                        : {
                            backgroundColor: 'rgba(255, 236, 239, 0.92)',
                            borderWidth: 1,
                            borderColor: 'rgba(184, 59, 102, 0.22)',
                            opacity: draft.trim().length > 0 || editingMsg ? 1 : 0.72,
                          },
                    ]}
                    delayPressIn={0}
                    hitSlop={6}
                    activeOpacity={0.72}
                    onPress={() => handleSend()}
                  >
                    <Ionicons
                      name={editingMsg ? 'checkmark' : 'send'}
                      size={18}
                      color={theme.isDark ? theme.primaryText : theme.primary}
                    />
                  </TouchableOpacity>
                </View>
              )}
            </>
          ) : (
            <FlatList
              data={sortedMembers}
              keyExtractor={(item) => item.id}
              renderItem={renderMemberItem}
              initialNumToRender={14}
              maxToRenderPerBatch={8}
              windowSize={7}
              keyboardShouldPersistTaps="handled"
              style={{ flex: 1 }}
              contentContainerStyle={{ gap: 10, paddingVertical: 6 }}
              showsVerticalScrollIndicator={false}
              ListHeaderComponent={
                <LinearGradient
                  colors={theme.isDark ? ['#64748B', '#475569', '#334155'] : [theme.primary, theme.primaryDark]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.directoryBanner}
                >
                  <View style={styles.dirLeft}>
                    <View
                      style={[
                        styles.dirIconBox,
                        { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.2)' : theme.primaryDark },
                      ]}
                    >
                      <Ionicons name="people" size={19} color={theme.isDark ? '#FDE68A' : '#FFE4E9'} />
                    </View>
                    <View>
                      <Text style={[styles.dirEyebrow, { color: theme.isDark ? '#FEF3C7' : '#FFE4E9' }]}>
                        UMMAH DIRECTORY
                      </Text>
                      <Text style={styles.dirCount}>
                        {community.length} {community.length === 1 ? 'Member' : 'Members'}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.dirOnlinePill,
                      { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.2)' : theme.primaryDark },
                    ]}
                  >
                    <View
                      style={[
                        styles.dirOnlineDot,
                        { backgroundColor: theme.isDark ? '#E2E8F0' : '#34D399' },
                      ]}
                    />
                    <Text style={styles.dirOnlineTxt}>{onlineCount} Online</Text>
                  </View>
                </LinearGradient>
              }
            />
          )}
        </View>
      </Wrapper>

      {/* Own-Message Seen-By Info Overlay */}
      {infoMsg && infoSeenSummary && (
        <Animated.View style={[styles.subOverlay, { opacity: infoOpacity }]}>
          <Pressable
            style={styles.infoModalBackdrop}
            onPress={() => setInfoMsgId(null)}
          >
            <Animated.View
              style={[
                styles.infoModalCard,
                {
                  backgroundColor: theme.surfaceOpaque,
                  borderColor: theme.border,
                  transform: [{ scale: infoScale }],
                },
              ]}
              onStartShouldSetResponder={() => true}
            >
              <View style={[styles.infoModalHeader, { borderBottomColor: theme.border }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={[styles.infoHeaderIcon, { backgroundColor: theme.primaryLight }]}>
                    <Ionicons name="checkmark-done" size={18} color={theme.primary} />
                  </View>
                  <View>
                    <Text style={[styles.infoModalTitle, { color: theme.text }]}>
                      Message Info
                    </Text>
                    <Text style={{ fontSize: 11.5, color: theme.textMuted }}>
                      Read by {infoSeenSummary.seenMembers.length} of {infoSeenSummary.totalRecipients}{' '}
                      {infoSeenSummary.totalRecipients === 1 ? 'member' : 'members'}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setInfoMsgId(null)}
                  hitSlop={10}
                  style={[styles.infoCloseBtn, { backgroundColor: theme.surfaceSoft }]}
                >
                  <Ionicons name="close" size={18} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <View
                style={[
                  styles.infoPreviewBox,
                  { backgroundColor: theme.primaryLight, borderColor: theme.border },
                ]}
              >
                <Text
                  style={{ fontSize: 13, fontWeight: '600', color: theme.text }}
                  numberOfLines={2}
                >
                  {infoMsg.text
                    ? infoMsg.text
                    : infoMsg.audioDataUrl
                      ? `🎤 Voice message (${Math.max(1, infoMsg.audioDurationSec ?? 1)}s)`
                      : '📷 Photo'}
                </Text>
                <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 4 }}>
                  Sent {formatSeenTimestamp(infoMsg.serverCreatedAt ?? infoMsg.createdAt, now.getTime())}
                  {infoMsg.editedAt ? ' · edited' : ''}
                </Text>
              </View>

              <ScrollView
                style={{ maxHeight: 330 }}
                contentContainerStyle={{ paddingBottom: 6 }}
                showsVerticalScrollIndicator={false}
              >
                <Text style={[styles.infoSectionTitle, { color: theme.primaryDark }]}>
                  Read by ({infoSeenSummary.seenMembers.length})
                </Text>
                {infoSeenSummary.seenMembers.length === 0 ? (
                  <View
                    style={[
                      styles.infoEmptyBox,
                      { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                    ]}
                  >
                    <Ionicons name="eye-off-outline" size={18} color={theme.textMuted} />
                    <Text style={{ fontSize: 12.5, color: theme.textMuted, flex: 1 }}>
                      No other community member has viewed this message yet.
                    </Text>
                  </View>
                ) : (
                  infoSeenSummary.seenMembers.map(({ member, seenAt }) => {
                    const meta = memberMetaMap.get(member.id);
                    return (
                      <View
                        key={member.id}
                        style={[styles.infoMemberRow, { borderBottomColor: theme.border }]}
                      >
                        <AvatarBadge
                          emblemId={meta?.emblemId ?? member.emblemId}
                          size={34}
                          goldRing={Boolean(meta?.goldRing)}
                          seasonTierIndex={meta?.tierIndex ?? 0}
                          trialStartedAt={meta?.trialStartedAt ?? member.createdAt}
                          nowMs={now.getTime()}
                          allowAdminUnlock={Boolean(meta?.isAdmin)}
                        />
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{ fontSize: 13.5, fontWeight: '700', color: theme.text }}
                            numberOfLines={1}
                          >
                            {member.name}
                          </Text>
                          <Text style={{ fontSize: 11, color: theme.textMuted }}>
                            🔥{meta?.streak ?? 0}d streak
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 2 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                            <Ionicons name="checkmark-done" size={14} color={theme.primary} />
                            <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.primaryDark }}>
                              Seen
                            </Text>
                          </View>
                          <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                            {formatSeenTimestamp(seenAt, now.getTime())}
                          </Text>
                        </View>
                      </View>
                    );
                  })
                )}

                {infoSeenSummary.unseenMembers.length > 0 && (
                  <>
                    <Text
                      style={[
                        styles.infoSectionTitle,
                        { color: theme.textMuted, marginTop: 14 },
                      ]}
                    >
                      Not seen yet ({infoSeenSummary.unseenMembers.length})
                    </Text>
                    {infoSeenSummary.unseenMembers.map((member) => {
                      const meta = memberMetaMap.get(member.id);
                      return (
                        <View
                          key={member.id}
                          style={[styles.infoMemberRow, { borderBottomColor: theme.border, opacity: 0.78 }]}
                        >
                          <AvatarBadge
                            emblemId={meta?.emblemId ?? member.emblemId}
                            size={32}
                            goldRing={Boolean(meta?.goldRing)}
                            seasonTierIndex={meta?.tierIndex ?? 0}
                            trialStartedAt={meta?.trialStartedAt ?? member.createdAt}
                            nowMs={now.getTime()}
                            allowAdminUnlock={Boolean(meta?.isAdmin)}
                          />
                          <View style={{ flex: 1 }}>
                            <Text
                              style={{ fontSize: 13, fontWeight: '600', color: theme.textSecondary }}
                              numberOfLines={1}
                            >
                              {member.name}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Ionicons name="checkmark" size={14} color={theme.textMuted} />
                            <Text style={{ fontSize: 11, color: theme.textMuted }}>Sent</Text>
                          </View>
                        </View>
                      );
                    })}
                  </>
                )}
              </ScrollView>
            </Animated.View>
          </Pressable>
        </Animated.View>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxImage && (
        <View style={styles.subOverlay}>
          <TouchableOpacity
            style={styles.lightboxBackdrop}
            activeOpacity={1}
            onPress={() => setLightboxImage(null)}
          >
            <Image source={{ uri: lightboxImage }} style={styles.lightboxImg} resizeMode="contain" />
          </TouchableOpacity>
        </View>
      )}
    </Animated.View>
    );
  }

  return (
    <GenieWarpContainer
      warpPhase={warpPhase}
      warpKey={warpKey}
      origin={chatGenieOrigin}
      style={styles.rootOverlay}
      onWarpComplete={handleWarpComplete}
    >
      {modalBody}
    </GenieWarpContainer>
  );
});

export const CommunityChatModal: React.FC = React.memo(() => {
  const { chatModalOpen } = useNoorFlowOverlays();
  if (!chatModalOpen) return null;
  return <CommunityChatModalInner />;
});

const styles = StyleSheet.create({
  rootOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    elevation: 24,
  },
  backdrop: { flex: 1 },
  sheet: { flex: 1, width: '100%', paddingHorizontal: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 6 },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 11.5, fontWeight: '700' },
  settingsPanel: { padding: 10, borderRadius: 14, borderWidth: 1, marginBottom: 10, gap: 8 },
  settingRow: { paddingVertical: 4 },
  segmentWrap: { flexDirection: 'row', padding: 4, borderRadius: 14, borderWidth: 1, gap: 4, marginBottom: 8 },
  segmentBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 10, gap: 6 },
  segmentText: { fontSize: 13, fontWeight: '700' },
  tabCountBadge: { paddingHorizontal: 7, paddingVertical: 1.5, borderRadius: 999 },
  searchBox: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, gap: 6, marginBottom: 8 },
  chatList: { flex: 1, marginHorizontal: -7 },
  emptyBox: { padding: 20, borderRadius: 18, borderWidth: 1, alignItems: 'center', marginTop: 20 },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, width: '100%', paddingHorizontal: 4, overflow: 'visible' },
  bubble: { maxWidth: '80%', padding: 10, borderRadius: 16, borderWidth: 1, flexShrink: 1 },
  senderName: { fontSize: 11, fontWeight: '800', marginBottom: 2 },
  replyQuote: { borderLeftWidth: 3, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 5 },
  msgText: { fontSize: 13.5, fontWeight: '600', lineHeight: 18, flexShrink: 1 },
  chatImage: { width: 190, height: 140, borderRadius: 12, marginBottom: 4 },
  timeRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4, marginTop: 3 },
  msgActionPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, borderWidth: 1 },
  msgActionBar: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 6,
    gap: 6,
  },
  msgActionBarTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  msgActionBarClose: {
    padding: 2,
  },
  msgActionBarPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  chipBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  emojiBar: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, paddingHorizontal: 6 },
  previewBanner: { padding: 8, borderRadius: 12, borderWidth: 1, marginBottom: 6, gap: 6 },
  previewRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mediaBar: { flexDirection: 'row', gap: 16, padding: 12, borderRadius: 16, borderWidth: 1, marginBottom: 8 },
  mediaOption: { alignItems: 'center', gap: 4 },
  mediaIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  mediaLabel: { fontSize: 11.5, fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingTop: 8, paddingBottom: 2, borderTopWidth: 1 },
  plusBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    borderRadius: 21,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'android' ? 8 : 10,
    fontSize: 14.5,
    fontWeight: '600',
    lineHeight: 20,
    includeFontPadding: false,
  },
  sendBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  voiceBubbleOuter: {
    minWidth: 224,
    paddingTop: 2,
  },
  voiceBubbleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  voicePlayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceSeekCol: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 6,
  },
  voiceWaveWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 2.5,
    height: 20,
  },
  voiceWaveBar: {
    width: 3,
    borderRadius: 2,
  },
  voiceProgressTrack: {
    height: 3.5,
    borderRadius: 2,
    position: 'relative',
    justifyContent: 'center',
  },
  voiceProgressFill: {
    height: 3.5,
    borderRadius: 2,
  },
  voiceProgressThumb: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    top: -3.25,
  },
  voiceMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 42,
    paddingRight: 2,
    marginTop: 1,
  },
  voiceDurText: {
    fontSize: 10.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  voiceLiveTag: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  voiceSpeedPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    minWidth: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceSpeedTxt: {
    fontSize: 10.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  recordingBar: {
    flex: 1,
    minHeight: 42,
    borderRadius: 21,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#DC2626',
  },
  recordingTimerTxt: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  recordingHintTxt: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },

  // Members Directory UI
  directoryBanner: {
    borderRadius: 20,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dirLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  dirIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dirEyebrow: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.7, color: '#FEF3C7' },
  dirCount: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  dirOnlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dirOnlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#E2E8F0' },
  dirOnlineTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },

  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
  },
  memberName: { fontSize: 14, fontWeight: '800', flexShrink: 1 },
  youPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  memberMeta: { fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  memberActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  calBtnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  mentionBtnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
  },

  // Member Calendar Scroll-Down View
  calTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  backCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calMemberName: { fontSize: 15, fontWeight: '800' },
  calMemberMeta: { fontSize: 11.5, fontWeight: '700' },
  replyChatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  replyChatPillText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },

  profileCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
  },
  masjidHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  masjidIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  masjidEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  masjidTitle: { fontSize: 14, fontWeight: '800' },

  summaryTilesRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  summaryTile: {
    flex: 1,
    borderRadius: 13,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  summaryVal: { fontSize: 14, fontWeight: '800' },
  summaryLbl: { fontSize: 9.5, fontWeight: '700', marginTop: 1, textAlign: 'center' },

  seasonDivider: { marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  seasonToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 15,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  seasonLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  trophyBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seasonExpanded: {
    marginTop: 8,
    borderRadius: 15,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  seasonPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  seasonDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  tierPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },

  calCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
  },
  calHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  monthChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  weekRow: { flexDirection: 'row', gap: 5 },
  weekdayLbl: { flex: 1, textAlign: 'center', fontSize: 10.5, fontWeight: '700' },
  calCellEmpty: { flex: 1, height: 38 },
  calCell: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginTop: 12,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendTxt: { fontSize: 10.5, fontWeight: '600' },

  breakdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  catCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  catCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  catBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  cat5Grid: { flexDirection: 'row', gap: 6 },
  catPrayerTile: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 2,
    alignItems: 'center',
  },
  cat2Grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catSubTile: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  cat3Stack: { gap: 8 },
  cat3Tile: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },

  subOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 25,
    elevation: 20,
  },
  infoModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  infoModalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
  },
  infoModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  infoHeaderIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoModalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  infoCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoPreviewBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
    marginBottom: 12,
  },
  infoSectionTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  infoEmptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  infoMemberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  lightboxImg: { width: '100%', height: '80%' },
});
