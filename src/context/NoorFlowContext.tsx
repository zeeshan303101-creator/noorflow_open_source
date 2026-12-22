import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GenieOriginRect } from '../components/GenieWarpView';
import { HapticManager } from '../utils/haptics';
import {
  AppNotification,
  BanRecord,
  ChatMessage,
  ChatReport,
  ComputedUserStats,
  LeaderboardEntry,
  Masjid,
  MasjidProofPhoto,
  ModerationConfig,
  PrayerName,
  PrayerStatus,
  TabKey,
  TasbihPhrase,
  UserProfile,
} from '../types/noorflow';
import {
  INITIAL_ALERTS,
  isSeasonalAvatarUnlocked,
  STARTER_MASJIDS,
  createStarterProfile,
} from '../data/mockData';
import { DARK_THEME, LIGHT_THEME, NoorTheme } from '../theme/theme';
import { isPlainObject, safeJsonParse, safeJsonStringify } from '../utils/safeJson';
import {
  compareChatMessages,
  createNfChatReport,
  deleteNfChatMessage,
  deleteNfMasjid,
  deleteNfUser,
  ensureFirebaseUid,
  fetchNfChatsOnce,
  fetchNfMasjidsOnce,
  fetchNfNotificationsOnce,
  fetchNfUserByUidOrEmail,
  fetchNfUsersOnce,
  FirebaseAuthUserInfo,
  GOOGLE_WEB_CLIENT_ID,
  isFirebaseConfigured,
  markNfMasjidDeleted,
  observeFirebaseAuth,
  patchNfUserFields,
  pushNfNotification,
  registerPushTokenWithServer,
  sendNfChatMessage,
  editNfChatMessage,
  markNfChatsSeen,
  signInFirebaseAnonymously,
  signInFirebaseWithGoogleIdToken,
  signOutFirebase,
  subscribeMyNfBan,
  subscribeNfBans,
  subscribeNfChats,
  subscribeNfMasjids,
  subscribeNfAppReleasePolicy,
  fetchNfAppReleasePolicyOnce,
  subscribeNfModerationConfig,
  subscribeNfNotifications,
  subscribeNfReports,
  subscribeNfUsers,
  triggerCommunityChatPushNotification,
  upsertNfMasjid,
  upsertNfUser,
} from '../services/firebase';
import {
  clearNativeGoogleSignIn,
  promptNativeGoogleSignIn,
} from '../services/googleAuth';
import { resolveProfileAfterGoogleSignIn } from '../utils/googleAuthRestore';
import { findMatchingUserRecord } from '../utils/authLookup';
import { getUnseenIncomingChatIds, markMessagesSeenLocally } from '../utils/chatSeenBy';
import { mergeMasjidsState, selectTopNotifications } from '../utils/masjidSync';
import { pruneOldAndCapProofs } from '../utils/masjidProofs';
import {
  CHAT_TTL_MS,
  computeChatExpiresAt,
  filterActiveChats,
} from '../utils/chatRetention';
import {
  computeSeasonalRank,
  computeUserStats,
  hasPrayerTimePassed,
  PRAYER_ORDER,
  toDateKey,
} from '../utils/prayerTimes';
import {
  isAdminBroadcastNotification,
  markCommunityChatMessageNotified,
  hasNotifiedCommunityChatMessage,
  notifyCommunityAlert,
  notifyIncomingCommunityMessage,
  registerForNativePushTokenAsync,
  requestNotificationPermissions,
  setCommunityChatForegroundFlag,
  subscribeNativePushTokenUpdates,
  subscribeNotificationTap,
  syncDailyJamaatReminders,
} from '../utils/notifications';
import {
  getActivePrayerSilenceWindow,
  syncAutoPrayerSilence,
} from '../utils/prayerSilence';
import { APP_VERSION_CODE, APP_VERSION_NAME } from '../constants/appVersion';
import {
  AppReleasePolicy,
  isAppUpdateRequired,
  isNewerAppUpdateAvailable,
} from '../utils/appUpdateGate';
import { isMemberTrulyOnline, sanitizeRealCommunity } from '../utils/communityMembers';
import {
  EffectiveModerationState,
  filterAbusiveMessage,
  getEffectiveModerationStatus,
  isAdminUser,
  normalizeModerationEmail,
} from '../utils/moderation';

export { isMemberTrulyOnline };

const DEFAULT_MODERATION_CONFIG: ModerationConfig = {
  customBlockedWords: [],
  autoFilterEnabled: true,
  autoWarnOnFilter: true,
  updatedAt: 0,
};

const STORAGE_KEY = '@noorflow_native_state_v4';
const CHAT_CACHE_KEY = '@noorflow_native_chats_v5';
const LAST_CHAT_NOTIF_AT_KEY = '@noorflow_last_chat_notif_ts_v1';
const DISMISSED_BROADCASTS_KEY = '@noorflow_dismissed_broadcasts_v1';

const scheduleIdlePersistence = (delayMs: number, runTask: () => void): (() => void) => {
  let cancelled = false;
  let idleId: number | null = null;
  const g = globalThis as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  const timer = setTimeout(() => {
    if (cancelled) return;
    const exec = () => {
      if (!cancelled) runTask();
    };
    if (typeof g.requestIdleCallback === 'function') {
      idleId = g.requestIdleCallback(exec, { timeout: 1500 });
    } else {
      requestAnimationFrame(exec);
    }
  }, delayMs);
  return () => {
    cancelled = true;
    clearTimeout(timer);
    if (idleId !== null && typeof g.cancelIdleCallback === 'function') {
      g.cancelIdleCallback(idleId);
    }
  };
};

interface NoorFlowContextValue {
  pledgeAccepted: boolean;
  acceptPledge: () => void;
  authChecked: boolean;
  googleUser: FirebaseAuthUserInfo | null;
  isGuest: boolean;
  continueAsGuest: () => Promise<void>;
  exitGuestMode: () => Promise<void>;
  signInWithGoogleAccount: () => Promise<{
    restored: boolean;
    mergedFromGuest: boolean;
    name: string;
  }>;
  hasOnboarded: boolean;
  isHydrated: boolean;
  completeOnboarding: (input: {
    name: string;
    age: number;
    emblemId: string;
    masjidId: string;
  }) => Promise<void>;
  theme: NoorTheme;
  isDark: boolean;
  toggleTheme: () => void;
  setActiveTab: (tab: TabKey) => void;
  now: Date;
  storageMode: 'firebase' | 'local';
  profile: UserProfile;
  community: UserProfile[];
  stats: ComputedUserStats;
  userRank: number;
  selectedDateKey: string;
  setSelectedDateKey: (dateKey: string) => void;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  updatePrayerStatus: (dateKey: string, prayer: PrayerName, status: PrayerStatus) => Promise<void>;
  setFridaySurahStatus: (dateKey: string, completed: boolean, surahName: string) => Promise<void>;
  uploadMasjidProofPhoto: (imageDataUrl: string) => Promise<void>;
  deleteMasjidProofPhoto: (photoId: string) => Promise<void>;
  toggleDailyChallenge: (dateKey: string, challengeId: string, completed: boolean) => Promise<void>;
  markAllPendingToday: () => Promise<void>;
  todayPendingCount: number;
  masjids: Masjid[];
  activeMasjid: Masjid;
  setSelectedMasjidId: (id: string) => Promise<void>;
  addMasjid: (masjid: Masjid) => Promise<void>;
  updateMasjid: (masjid: Masjid) => Promise<void>;
  removeMasjid: (masjid: Masjid) => Promise<void>;
  leaderboard: LeaderboardEntry[];
  incrementTasbih: (phrase: TasbihPhrase, completedCycle?: boolean) => void;
  flushTasbihUpdates: () => Promise<void>;
  completeTasbihRound: () => Promise<void>;
  resetTasbihCounts: () => void;
  togglePlannerItem: (itemId: string) => Promise<void>;
  addReflection: (mood: string, gratitude: string, intention: string) => Promise<void>;
  logoutAccount: () => Promise<void>;
  resetAccount: () => Promise<void>;
  // Stable modal controls (open flags live in NoorFlowOverlayContext to eliminate full-app re-renders)
  openCheckIn: (dateKey: string, prayer: PrayerName) => void;
  closeCheckIn: () => void;
  openTasbihPrompt: (prayer: PrayerName, mode: 'Jamaat' | 'Qaza') => void;
  closeTasbihPrompt: () => void;
  setTasbihModalOpen: (open: boolean) => void;
  setChallengesModalOpen: (open: boolean) => void;
  setRankingModalOpen: (open: boolean) => void;
  setChatModalOpen: (open: boolean) => void;
  openModalWithGenie: (target: GenieModalTarget, origin: GenieOriginRect | null) => void;
  openTimingsWithGenie: (origin: GenieOriginRect | null) => void;
  setCommunityChatVisible: (visible: boolean) => void;
  setAlertsOpen: (open: boolean) => void;
  toggleAlerts: () => void;
  isAdmin: boolean;
  myModeration: EffectiveModerationState;
  appReleasePolicy: AppReleasePolicy | null;
  isUpdateRequired: boolean;
  isUpdateAvailable: boolean;
  checkForAppUpdate: () => Promise<{
    policy: AppReleasePolicy | null;
    updateRequired: boolean;
    updateAvailable: boolean;
  }>;

  dismissMyWarning: () => Promise<void>;
}

interface NoorFlowChatContextValue {
  chats: ChatMessage[];
  moderationConfig: ModerationConfig;
  validateChatText: (text: string) => { ok: boolean; reason?: string };
  sendChatMessage: (params: {
    text?: string;
    imageDataUrl?: string;
    audioDataUrl?: string;
    audioDurationSec?: number;
    replyTo?: ChatMessage['replyTo'];
  }) => Promise<void>;
  retryChatMessage: (msg: ChatMessage) => Promise<void>;
  editChatMessage: (messageId: string, newText: string) => Promise<void>;

  submitChatReport: (msg: ChatMessage, senderName: string, reason: string) => Promise<void>;
  markChatsSeen: (messageIds: string[]) => Promise<void>;
  clearChatForMe: () => Promise<void>;
  setTypingStatus: (target: string | null) => void;
  setCommunityChatVisible: (visible: boolean) => void;
}

interface NoorFlowAlertsContextValue {
  alerts: AppNotification[];
  unreadAlertCount: number;
  activeBroadcast: AppNotification | null;
  dismissBroadcast: (id: string) => void;
  markAllAlertsRead: () => void;
}

interface NoorFlowTabContextValue {
  activeTab: TabKey;
}

export type GenieModalTarget = 'challenges' | 'ranking' | 'chat' | 'tasbih';

interface NoorFlowOverlayContextValue {
  checkInTarget: { dateKey: string; prayer: PrayerName } | null;
  tasbihPrompt: { prayer: PrayerName; mode: 'Jamaat' | 'Qaza' } | null;
  tasbihModalOpen: boolean;
  tasbihGenieOrigin: GenieOriginRect | null;
  tasbihGenieKey: number;
  challengesModalOpen: boolean;
  challengesGenieOrigin: GenieOriginRect | null;
  challengesGenieKey: number;
  rankingModalOpen: boolean;
  rankingGenieOrigin: GenieOriginRect | null;
  rankingGenieKey: number;
  chatModalOpen: boolean;
  chatGenieOrigin: GenieOriginRect | null;
  chatGenieKey: number;
  timingsGenieOrigin: GenieOriginRect | null;
  timingsGenieKey: number;
  alertsOpen: boolean;

}

const NoorFlowContext = createContext<NoorFlowContextValue | null>(null);
const NoorFlowChatContext = createContext<NoorFlowChatContextValue | null>(null);
const NoorFlowAlertsContext = createContext<NoorFlowAlertsContextValue | null>(null);
const NoorFlowTabContext = createContext<NoorFlowTabContextValue | null>(null);
const NoorFlowOverlayContext = createContext<NoorFlowOverlayContextValue | null>(null);

export const NoorFlowProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pledgeAccepted, setPledgeAccepted] = useState(false);
  const [authChecked, setAuthChecked] = useState(!isFirebaseConfigured);
  const [googleUser, setGoogleUser] = useState<FirebaseAuthUserInfo | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [hasOnboarded, setHasOnboarded] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [isDark, setIsDark] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('prayers');
  const [profile, setProfile] = useState<UserProfile>(() => createStarterProfile('znshami'));
  const [community, setCommunity] = useState<UserProfile[]>([]);
  const [masjids, setMasjids] = useState<Masjid[]>(STARTER_MASJIDS);
  const [chats, setChats] = useState<ChatMessage[]>([]);
  const [alerts, setAlerts] = useState<AppNotification[]>(INITIAL_ALERTS);
  const [readAlertIds, setReadAlertIds] = useState<Record<string, boolean>>({});
  const [dismissedBroadcastIds, setDismissedBroadcastIds] = useState<Record<string, boolean>>({});
  const [selectedDateKey, setSelectedDateKey] = useState(() => toDateKey(new Date()));
  const [storageMode, setStorageMode] = useState<'firebase' | 'local'>(
    isFirebaseConfigured ? 'firebase' : 'local'
  );

  // Modals
  const [checkInTarget, setCheckInTarget] = useState<{ dateKey: string; prayer: PrayerName } | null>(null);
  const [tasbihPrompt, setTasbihPrompt] = useState<{ prayer: PrayerName; mode: 'Jamaat' | 'Qaza' } | null>(null);
  const [tasbihModalOpen, setTasbihModalOpenState] = useState(false);
  const [tasbihGenieOrigin, setTasbihGenieOrigin] = useState<GenieOriginRect | null>(null);
  const [tasbihGenieKey, setTasbihGenieKey] = useState(0);
  const [challengesModalOpen, setChallengesModalOpenState] = useState(false);
  const [challengesGenieOrigin, setChallengesGenieOrigin] = useState<GenieOriginRect | null>(null);
  const [challengesGenieKey, setChallengesGenieKey] = useState(0);
  const [rankingModalOpen, setRankingModalOpenState] = useState(false);
  const [rankingGenieOrigin, setRankingGenieOrigin] = useState<GenieOriginRect | null>(null);
  const [rankingGenieKey, setRankingGenieKey] = useState(0);
  const [chatModalOpen, setChatModalOpenState] = useState(false);
  const [chatGenieOrigin, setChatGenieOrigin] = useState<GenieOriginRect | null>(null);
  const [chatGenieKey, setChatGenieKey] = useState(0);
  const [timingsGenieOrigin, setTimingsGenieOrigin] = useState<GenieOriginRect | null>(null);
  const [timingsGenieKey, setTimingsGenieKey] = useState(0);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const [myBanRecord, setMyBanRecord] = useState<BanRecord | null>(null);
  const [banRecords, setBanRecords] = useState<BanRecord[]>([]);
  const [reports, setReports] = useState<ChatReport[]>([]);
  const [moderationConfig, setModerationConfig] = useState<ModerationConfig>(
    DEFAULT_MODERATION_CONFIG
  );
  const [appReleasePolicy, setAppReleasePolicy] = useState<AppReleasePolicy | null>(null);
  const appReleasePolicyRef = useRef<AppReleasePolicy | null>(null);
  appReleasePolicyRef.current = appReleasePolicy;
  const isUpdateRequired = useMemo(
    () => isAppUpdateRequired(APP_VERSION_CODE, appReleasePolicy),
    [appReleasePolicy]
  );
  const isUpdateAvailable = useMemo(
    () => isNewerAppUpdateAvailable(APP_VERSION_CODE, APP_VERSION_NAME, appReleasePolicy),
    [appReleasePolicy]
  );
  const [localFilterWarning, setLocalFilterWarning] = useState<{
    message: string;
    at: number;
  } | null>(null);

  const isAdmin = useMemo(
    () => isAdminUser(googleUser?.email, isGuest),
    [googleUser?.email, isGuest]
  );

  const myModeration = useMemo(() => {
    const eff = getEffectiveModerationStatus(profile, myBanRecord, now.getTime());
    if (
      localFilterWarning &&
      (!eff.lastWarningAt || localFilterWarning.at > eff.lastWarningAt)
    ) {
      return {
        ...eff,
        lastWarning: localFilterWarning.message,
        lastWarningAt: localFilterWarning.at,
      };
    }
    return eff;
  }, [profile, myBanRecord, now, localFilterWarning]);

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const profileIdRef = useRef(profile.id);
  profileIdRef.current = profile.id;
  const communityRef = useRef<UserProfile[]>(community);
  communityRef.current = community;
  const chatsRef = useRef<ChatMessage[]>(chats);
  chatsRef.current = chats;
  const pendingLocalMasjidsRef = useRef<Map<string, Masjid>>(new Map());
  const deletedMasjidIdsRef = useRef<Set<string>>(new Set());
  const masjidsRef = useRef<Masjid[]>(masjids);
  masjidsRef.current = masjids;
  const firebaseUidRef = useRef<string | null>(null);
  const authUidRef = useRef<string | null>(null);
  const googleUserRef = useRef<FirebaseAuthUserInfo | null>(googleUser);
  googleUserRef.current = googleUser;
  const signInTransitionRef = useRef(false);
  const lastLocalMutationAtRef = useRef(0);
  const isGuestRef = useRef(isGuest);
  isGuestRef.current = isGuest;
  const hasOnboardedRef = useRef(hasOnboarded);
  hasOnboardedRef.current = hasOnboarded;
  const pledgePersistedRef = useRef(false);
  const knownChatIdsRef = useRef<Set<string> | null>(null);
  const notifiedChatIdsRef = useRef<Set<string>>(new Set());
  const communityChatVisibleRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  const lastChatNotifAtRef = useRef<number>(Date.now());
  const knownNotifIdsRef = useRef<Set<string> | null>(null);
  const notifiedAlertIdsRef = useRef<Set<string>>(new Set());
  const tasbihFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tasbihDirtyRef = useRef(false);
  const lastTypingSentAtRef = useRef(0);
  const myBanRecordRef = useRef<BanRecord | null>(myBanRecord);
  myBanRecordRef.current = myBanRecord;
  const myModerationRef = useRef(myModeration);
  myModerationRef.current = myModeration;
  const moderationConfigRef = useRef(moderationConfig);
  moderationConfigRef.current = moderationConfig;
  const isAdminRef = useRef(isAdmin);
  isAdminRef.current = isAdmin;
  const lastRegisteredPushKeyRef = useRef<string>('');

  const syncPushTokenIfNeeded = useCallback(
    (uid: string, profileId: string, token: string, platform: 'android' | 'ios' = 'android') => {
      const regKey = `${uid}:${profileId}:${token}`;
      if (lastRegisteredPushKeyRef.current === regKey) return;
      lastRegisteredPushKeyRef.current = regKey;
      void registerPushTokenWithServer(token, profileId, platform);
    },
    []
  );

  const setCommunityChatVisible = useCallback((visible: boolean) => {
    communityChatVisibleRef.current = visible;
    setCommunityChatForegroundFlag(visible && appStateRef.current === 'active');
    if (visible) {
      const ts = Date.now();
      lastChatNotifAtRef.current = ts;
      AsyncStorage.setItem(LAST_CHAT_NOTIF_AT_KEY, String(ts)).catch(() => {});
    }
  }, []);

  useEffect(() => {
    return () => {
      if (tasbihFlushTimerRef.current) clearTimeout(tasbihFlushTimerRef.current);
    };
  }, []);

  // Open Community Chat when user taps a Community Chat notification banner
  useEffect(() => {
    return subscribeNotificationTap(() => {
      setChatModalOpen(true);
    });
  }, []);

  // Sync global HapticManager preference with user's haptics toggle
  useEffect(() => {
    HapticManager.setEnabled(profile.chatHapticsEnabled ?? true);
  }, [profile.chatHapticsEnabled]);

  // Prompt notification permissions proactively once onboarded
  useEffect(() => {
    if (isHydrated && hasOnboarded) {
      requestNotificationPermissions().catch(() => {});
    }
  }, [isHydrated, hasOnboarded]);

  // Live clock tick (10s for presence accuracy) + 8s heartbeat + periodic server sync + AppState foreground sync
  useEffect(() => {
    const syncNow = () => {
      if (hasOnboardedRef.current && !isGuestRef.current && AppState.currentState === 'active') {
        const uid = firebaseUidRef.current || profileIdRef.current;
        if (uid && uid !== 'znshami' && !uid.startsWith('guest-')) {
          patchNfUserFields(uid, {
            online: true,
            lastActiveAt: Date.now(),
          }).catch(() => {});
        }
      }
    };

    // Only tick React state on actual minute boundaries; keep presence heartbeat at 25s to reduce snapshot fan-out
    const clockId = setInterval(() => {
      setNow((prev) =>
        Math.floor(prev.getTime() / 60_000) === Math.floor(Date.now() / 60_000)
          ? prev
          : new Date()
      );
    }, 20_000);
    const heartbeatId = setInterval(syncNow, 25_000);
    const appSub = AppState.addEventListener('change', (state) => {
      appStateRef.current = state;
      setCommunityChatForegroundFlag(communityChatVisibleRef.current && state === 'active');
      if (!hasOnboardedRef.current || isGuestRef.current) return;
      const uid = firebaseUidRef.current || profileIdRef.current;
      if (uid && uid !== 'znshami' && !uid.startsWith('guest-')) {
        patchNfUserFields(uid, {
          online: state === 'active',
          lastActiveAt: Date.now(),
        }).catch(() => {});
      }
    });
    return () => {
      clearInterval(clockId);
      clearInterval(heartbeatId);
      appSub.remove();
    };
  }, []);

  // Load local cache + connect to Firebase Auth & Firestore collections (with long-polling & periodic fallback)
  useEffect(() => {
    let unsubUsers = () => {};
    let unsubMasjids = () => {};
    let unsubChats = () => {};
    let unsubNotifs = () => {};
    let unsubMyBan = () => {};
    let unsubModConfig = () => {};
    let unsubReports = () => {};
    let unsubBans = () => {};
    let unsubAppRelease = () => {};
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let deferredRafId: number | null = null;
    let deferredTimerId: ReturnType<typeof setTimeout> | null = null;
    let authEpoch = 0;

    const handleUsers = (remoteUsers: UserProfile[], fbUid: string, isAnon = false) => {
      setCommunity(remoteUsers);
      communityRef.current = remoteUsers;
      if (isAnon || isGuestRef.current || signInTransitionRef.current) return;
      // Strict per-device account isolation: bind only to this signed-in Firebase Auth UID
      const found = remoteUsers.find((u) => u.id === fbUid);
      if (found && hasOnboardedRef.current) {
        const localWriteAt = lastLocalMutationAtRef.current;
        const remoteTs = found.lastActiveAt ?? 0;
        if (Date.now() - localWriteAt > 2500 || remoteTs >= localWriteAt) {
          profileRef.current = found;
          profileIdRef.current = found.id;
          setProfile(found);
        }
      } else if (
        hasOnboardedRef.current &&
        googleUserRef.current &&
        myBanRecordRef.current?.status !== 'banned' &&
        profileRef.current?.moderation?.status !== 'banned'
      ) {
        setProfile((prev) => {
          const next = {
            ...prev,
            id: fbUid,
            email: googleUserRef.current?.email || prev.email,
            online: true,
            lastActiveAt: Date.now(),
          };
          profileRef.current = next;
          profileIdRef.current = next.id;
          upsertNfUser(next).catch(() => {});
          return next;
        });
      }
    };

    const handleChats = (remoteChats: ChatMessage[]) => {
      const freshRemote = filterActiveChats(remoteChats, Date.now());
      const suppressChatBanner =
        communityChatVisibleRef.current && appStateRef.current === 'active';
      const selfId = profileIdRef.current;
      const fbUid = firebaseUidRef.current;
      const cutoffTs = lastChatNotifAtRef.current;
      const recentWindowStart = Date.now() - 10 * 60_000;
      let maxNotifiedTs = cutoffTs;

      if (knownChatIdsRef.current !== null) {
        for (const m of freshRemote) {
          if (!knownChatIdsRef.current.has(m.id) && !notifiedChatIdsRef.current.has(m.id)) {
            notifiedChatIdsRef.current.add(m.id);
            const msgTs = m.serverCreatedAt ?? m.createdAt ?? 0;
            if (msgTs > maxNotifiedTs) maxNotifiedTs = msgTs;
            if (!suppressChatBanner && !hasNotifiedCommunityChatMessage(m.id)) {
              const sender = communityRef.current.find((u) => u.id === m.senderId);
              markCommunityChatMessageNotified(m.id);
              notifyIncomingCommunityMessage({
                messageId: m.id,
                senderId: m.senderId,
                currentUserId: selfId,
                firebaseUid: fbUid,
                senderName: sender?.name || 'Community Member',
                text: m.text || (m.audioDataUrl ? '🎤 Voice message' : ''),
                hasImage: Boolean(m.imageDataUrl),
                replyToSenderId: m.replyTo?.senderId,
                replyToSenderName: m.replyTo?.senderName,
              }).catch(() => {});
            }
          }
        }
      } else if (!suppressChatBanner && hasOnboardedRef.current && !isGuestRef.current) {
        // First snapshot after reopen/launch: surface only fresh unseen incoming messages since last active check
        const catchup = freshRemote
          .filter((m) => {
            const msgTs = m.serverCreatedAt ?? m.createdAt ?? 0;
            const seenByMe = Boolean((selfId && m.seenBy?.[selfId]) || (fbUid && m.seenBy?.[fbUid]));
            return (
              msgTs > cutoffTs &&
              msgTs >= recentWindowStart &&
              !seenByMe &&
              !notifiedChatIdsRef.current.has(m.id) &&
              m.senderId !== selfId &&
              m.senderId !== fbUid
            );
          })
          .slice(-2);
        for (const m of catchup) {
          notifiedChatIdsRef.current.add(m.id);
          const msgTs = m.serverCreatedAt ?? m.createdAt ?? 0;
          if (msgTs > maxNotifiedTs) maxNotifiedTs = msgTs;
          const sender = communityRef.current.find((u) => u.id === m.senderId);
          markCommunityChatMessageNotified(m.id);
          notifyIncomingCommunityMessage({
            messageId: m.id,
            senderId: m.senderId,
            currentUserId: selfId,
            firebaseUid: fbUid,
            senderName: sender?.name || 'Community Member',
            text: m.text || (m.audioDataUrl ? '🎤 Voice message' : ''),
            hasImage: Boolean(m.imageDataUrl),
            replyToSenderId: m.replyTo?.senderId,
            replyToSenderName: m.replyTo?.senderName,
          }).catch(() => {});
        }
      }

      if (suppressChatBanner) {
        const latestMsgTs = freshRemote.reduce(
          (mx, m) => Math.max(mx, m.serverCreatedAt ?? m.createdAt ?? 0),
          maxNotifiedTs
        );
        maxNotifiedTs = Math.max(maxNotifiedTs, latestMsgTs, Date.now());
      }
      if (maxNotifiedTs > cutoffTs) {
        lastChatNotifAtRef.current = maxNotifiedTs;
        AsyncStorage.setItem(LAST_CHAT_NOTIF_AT_KEY, String(maxNotifiedTs)).catch(() => {});
      }

      knownChatIdsRef.current = new Set(freshRemote.map((c) => c.id));
      setChats((prev) => {
        const remoteIds = new Set(freshRemote.map((c) => c.id));
        const pendingOrFailed = prev.filter(
          (m) => (m.deliveryStatus === 'sending' || m.deliveryStatus === 'failed') && !remoteIds.has(m.id)
        );
        const next =
          pendingOrFailed.length > 0
            ? [...freshRemote, ...pendingOrFailed].sort(compareChatMessages)
            : freshRemote;
        if (prev.length === next.length) {
          let identical = true;
          for (let i = 0; i < prev.length; i += 1) {
            const a = prev[i];
            const b = next[i];
            if (
              a.id !== b.id ||
              a.text !== b.text ||
              a.editedAt !== b.editedAt ||
              a.serverCreatedAt !== b.serverCreatedAt ||
              a.deliveryStatus !== b.deliveryStatus ||
              Object.keys(a.seenBy || {}).length !== Object.keys(b.seenBy || {}).length
            ) {
              identical = false;
              break;
            }
          }
          if (identical) return prev;
        }
        return next;
      });
    };

    const handleNotifs = (remoteNotifs: AppNotification[]) => {
      if (knownNotifIdsRef.current !== null) {
        for (const n of remoteNotifs) {
          if (!knownNotifIdsRef.current.has(n.id) && !notifiedAlertIdsRef.current.has(n.id)) {
            notifiedAlertIdsRef.current.add(n.id);
            if (n.type !== 'chat' && !isAdminBroadcastNotification(n)) {
              notifyCommunityAlert(n, profileIdRef.current).catch(() => {});
            }
          }
        }
      }
      knownNotifIdsRef.current = new Set(remoteNotifs.map((n) => n.id));
      if (remoteNotifs.length > 0) setAlerts(remoteNotifs);
    };

    // Unmount guard & cleanup for debounced timers
    let cancelled = false;
    let lastReleaseCheckAt = 0;

    fetchNfAppReleasePolicyOnce()
      .then((p) => {
        lastReleaseCheckAt = Date.now();
        if (!cancelled && p) setAppReleasePolicy(p);
      })
      .catch(() => {});

    (async () => {
      try {
        const [rawCore, rawChats, rawNotifTs, rawDismissedBroadcasts] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          AsyncStorage.getItem(CHAT_CACHE_KEY),
          AsyncStorage.getItem(LAST_CHAT_NOTIF_AT_KEY),
          AsyncStorage.getItem(DISMISSED_BROADCASTS_KEY),
        ]);
        if (cancelled) return;
        if (rawDismissedBroadcasts) {
          const parsedDismissed = safeJsonParse<Record<string, boolean>>(rawDismissedBroadcasts, {});
          if (isPlainObject(parsedDismissed)) {
            setDismissedBroadcastIds(parsedDismissed);
          }
        }
        if (rawNotifTs) {
          const parsedTs = Number(rawNotifTs);
          if (Number.isFinite(parsedTs) && parsedTs > 0) {
            lastChatNotifAtRef.current = parsedTs;
          }
        }
        if (rawCore) {
          const parsed = safeJsonParse<Record<string, any> | null>(rawCore, null);
          if (parsed && typeof parsed === 'object') {
            if (parsed.pledgeAccepted !== undefined) {
              const accepted = Boolean(parsed.pledgeAccepted);
              setPledgeAccepted(accepted);
              pledgePersistedRef.current = accepted;
            }
            if (parsed.isDark !== undefined) setIsDark(Boolean(parsed.isDark));
            if (parsed.isGuest !== undefined) {
              setIsGuest(Boolean(parsed.isGuest));
              isGuestRef.current = Boolean(parsed.isGuest);
            }
            if (parsed.hasOnboarded !== undefined) {
              setHasOnboarded(Boolean(parsed.hasOnboarded));
              hasOnboardedRef.current = Boolean(parsed.hasOnboarded);
            }
            if (isPlainObject(parsed.profile)) {
              const starter = createStarterProfile();
              const rawProfile = parsed.profile as Partial<UserProfile>;
              const sanitizedProfile: UserProfile = {
                ...starter,
                ...rawProfile,
                logs: isPlainObject(rawProfile.logs) ? rawProfile.logs : {},
                tasbih: isPlainObject(rawProfile.tasbih)
                  ? { ...starter.tasbih, ...rawProfile.tasbih }
                  : starter.tasbih,
                masjidProofs: Array.isArray(rawProfile.masjidProofs)
                  ? rawProfile.masjidProofs
                  : [],
              };
              profileRef.current = sanitizedProfile;
              profileIdRef.current = sanitizedProfile.id;
              setProfile(sanitizedProfile);
            }
            if (Array.isArray(parsed.masjids) && parsed.masjids.length) setMasjids(parsed.masjids);
            if (Array.isArray(parsed.community) && parsed.community.length) {
              setCommunity(parsed.community);
              communityRef.current = parsed.community;
            }
            if (Array.isArray(parsed.alerts) && parsed.alerts.length) setAlerts(parsed.alerts);
            if (isPlainObject(parsed.readAlertIds)) {
              setReadAlertIds(parsed.readAlertIds as Record<string, boolean>);
            }
            if (!rawChats && Array.isArray(parsed.chats) && parsed.chats.length) {
              setChats(filterActiveChats([...parsed.chats], Date.now()).sort(compareChatMessages));
            }
          }
        }
        if (rawChats) {
          const parsedChats = safeJsonParse<ChatMessage[]>(rawChats, []);
          if (Array.isArray(parsedChats) && parsedChats.length > 0) {
            const restored = filterActiveChats(parsedChats, Date.now())
              .map((m) => (m.deliveryStatus === 'sending' ? { ...m, deliveryStatus: 'failed' as const } : m))
              .sort(compareChatMessages);
            setChats(restored);
          }
        }
      } catch {
        // Ignore storage read errors
      } finally {
        if (!cancelled) setIsHydrated(true);
      }
    })();

    let lastLightSyncAt = 0;
    let lastChatSnapAt = 0;

    const refreshLightFromServer = async (fbUid: string, includeChats = false) => {
      const nowMs = Date.now();
      lastLightSyncAt = nowMs;
      const [uList, mList, nList, cList] = await Promise.all([
        fetchNfUsersOnce(),
        fetchNfMasjidsOnce(),
        fetchNfNotificationsOnce(),
        includeChats ? fetchNfChatsOnce() : Promise.resolve(null),
      ]);
      if (uList) handleUsers(uList, fbUid);
      if (mList) {
        for (const r of mList) {
          if (!r.deleted) {
            pendingLocalMasjidsRef.current.delete(r.id);
            deletedMasjidIdsRef.current.delete(r.id);
          } else {
            deletedMasjidIdsRef.current.add(r.id);
          }
        }
        setMasjids(
          mergeMasjidsState({
            starterMasjids: STARTER_MASJIDS,
            remoteMasjids: mList,
            pendingLocalMasjids: pendingLocalMasjidsRef.current,
            deletedMasjidIds: deletedMasjidIdsRef.current,
          })
        );
      }
      if (nList) handleNotifs(nList);
      if (cList) handleChats(cList);
    };

    const unsubAuth = observeFirebaseAuth((fbUser) => {
      setAuthChecked(true);
      if (!fbUser) {
        firebaseUidRef.current = null;
        authUidRef.current = null;
        googleUserRef.current = null;
        setGoogleUser(null);
        setMyBanRecord(null);
        setBanRecords([]);
        setReports([]);

        setStorageMode('local');
        unsubUsers();
        unsubMasjids();
        unsubChats();
        unsubNotifs();
        unsubMyBan();
        unsubModConfig();
        unsubReports();
        unsubBans();
        unsubAppRelease();
        if (deferredRafId !== null) {
          cancelAnimationFrame(deferredRafId);
          deferredRafId = null;
        }
        if (deferredTimerId !== null) {
          clearTimeout(deferredTimerId);
          deferredTimerId = null;
        }
        authEpoch += 1;
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        if (isGuestRef.current) {
          signInFirebaseAnonymously().catch(() => {});
        }
        return;
      }

      const isAnon = fbUser.isAnonymous;
      if (isAnon) {
        firebaseUidRef.current = null;
        googleUserRef.current = null;
        setGoogleUser(null);
        setStorageMode('local');
      } else {
        firebaseUidRef.current = fbUser.uid;
        googleUserRef.current = fbUser;
        setGoogleUser(fbUser);
        setStorageMode('firebase');
      }

      const fbUid = fbUser.uid;
      authUidRef.current = fbUid;

      unsubUsers();
      unsubMasjids();
      unsubChats();
      unsubNotifs();
      unsubMyBan();
      unsubModConfig();
      unsubReports();
      unsubBans();
      unsubAppRelease();
      if (deferredRafId !== null) {
        cancelAnimationFrame(deferredRafId);
        deferredRafId = null;
      }
      if (deferredTimerId !== null) {
        clearTimeout(deferredTimerId);
        deferredTimerId = null;
      }
      if (pollTimer) clearInterval(pollTimer);
      const currentEpoch = ++authEpoch;

      // Immediately announce online presence only for authenticated (non-guest) users
      if (!isAnon && !isGuestRef.current && hasOnboardedRef.current && !signInTransitionRef.current) {
        const activeUid = profileIdRef.current === 'znshami' ? fbUid : profileIdRef.current;
        patchNfUserFields(activeUid, { online: true, lastActiveAt: Date.now() }).catch(() => {});
      }

      // Yield past initial frame commit before attaching heavy Firestore listeners
      deferredRafId = requestAnimationFrame(() => {
        deferredRafId = null;
        deferredTimerId = setTimeout(() => {
          deferredTimerId = null;
          if (cancelled || currentEpoch !== authEpoch) return;

          unsubUsers = subscribeNfUsers((remoteUsers) => handleUsers(remoteUsers, fbUid, isAnon));
          unsubMyBan = subscribeMyNfBan(
            fbUid,
            isAnon ? null : fbUser.email,
            (ban) => setMyBanRecord(ban)
          );
          unsubModConfig = subscribeNfModerationConfig((cfg) => setModerationConfig(cfg));
          unsubAppRelease = subscribeNfAppReleasePolicy((p) => setAppReleasePolicy(p));
          if (!isAnon && isAdminUser(fbUser.email, false)) {
            unsubReports = subscribeNfReports((items) => setReports(items));
            unsubBans = subscribeNfBans((bans) => setBanRecords(bans));
          } else {
            setReports([]);
            setBanRecords([]);
          }
          unsubMasjids = subscribeNfMasjids((remoteMasjids) => {
            for (const r of remoteMasjids) {
              if (!r.deleted) {
                pendingLocalMasjidsRef.current.delete(r.id);
                deletedMasjidIdsRef.current.delete(r.id);
              } else {
                deletedMasjidIdsRef.current.add(r.id);
              }
            }
            setMasjids(
              mergeMasjidsState({
                starterMasjids: STARTER_MASJIDS,
                remoteMasjids,
                pendingLocalMasjids: pendingLocalMasjidsRef.current,
                deletedMasjidIds: deletedMasjidIdsRef.current,
              })
            );
          });
          unsubChats = subscribeNfChats((remoteChats) => {
            lastChatSnapAt = Date.now();
            handleChats(remoteChats);
          });
          unsubNotifs = subscribeNfNotifications((remoteNotifs) => handleNotifs(remoteNotifs));

          // Single lightweight initial catch-up + low-overhead 45s safety check
          refreshLightFromServer(fbUid, true).catch(() => {});

          const activeProfileId =
            profileIdRef.current && profileIdRef.current !== 'znshami'
              ? profileIdRef.current
              : fbUid;
          registerForNativePushTokenAsync()
            .then((res) => {
              if (!res || cancelled || currentEpoch !== authEpoch) return;
              syncPushTokenIfNeeded(fbUid, activeProfileId, res.token, res.platform);
            })
            .catch(() => {});
          if (pollTimer) clearInterval(pollTimer);
          pollTimer = setInterval(() => {
            if (AppState.currentState === 'active') {
              const needChatCatchup = Date.now() - lastChatSnapAt > 50_000;
              refreshLightFromServer(fbUid, needChatCatchup).catch(() => {});
            }
          }, 45_000);
        }, 16);
      });
    });

    const fgSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        if (Date.now() - lastReleaseCheckAt > 15_000) {
          lastReleaseCheckAt = Date.now();
          fetchNfAppReleasePolicyOnce()
            .then((p) => {
              if (!cancelled && p) setAppReleasePolicy(p);
            })
            .catch(() => {});
        }
        if (firebaseUidRef.current && Date.now() - lastLightSyncAt > 3_000) {
          const needChats = Date.now() - lastChatSnapAt > 10_000;
          refreshLightFromServer(firebaseUidRef.current, needChats).catch(() => {});
        }
      }
    });

    const unsubPushRefresh = subscribeNativePushTokenUpdates((token, platform) => {
      const uid = authUidRef.current || firebaseUidRef.current;
      if (!uid || cancelled) return;
      const activeProfileId =
        profileIdRef.current && profileIdRef.current !== 'znshami' ? profileIdRef.current : uid;
      syncPushTokenIfNeeded(uid, activeProfileId, token, platform);
    });

    return () => {
      cancelled = true;
      unsubPushRefresh();
      if (tasbihFlushTimerRef.current) {
        clearTimeout(tasbihFlushTimerRef.current);
        tasbihFlushTimerRef.current = null;
      }
      unsubAuth();
      unsubUsers();
      unsubMasjids();
      unsubChats();
      unsubNotifs();
      unsubMyBan();
      unsubModConfig();
      unsubReports();
      unsubBans();
      unsubAppRelease();
      if (deferredRafId !== null) cancelAnimationFrame(deferredRafId);
      if (deferredTimerId !== null) clearTimeout(deferredTimerId);
      if (pollTimer) clearInterval(pollTimer);
      fgSub.remove();
    };
  }, []);

  const buildCorePayload = (overrides?: {
    pledgeAccepted?: boolean;
    isGuest?: boolean;
    hasOnboarded?: boolean;
    profile?: UserProfile;
  }) => {
    const activeProf = overrides?.profile ?? profile;
    // Strip heavy base64 proof images from cached secondary community profiles to keep local JSON tiny
    const compactCommunity = community.slice(0, 120).map((m) =>
      m.id === activeProf.id || !m.masjidProofs?.length
        ? m
        : { ...m, masjidProofs: m.masjidProofs.map((p) => ({ ...p, imageDataUrl: '' })) }
    );
    return {
      pledgeAccepted:
        overrides?.pledgeAccepted ??
        Boolean(pledgeAccepted && (googleUser || isGuest || pledgePersistedRef.current)),
      isDark,
      isGuest: overrides?.isGuest ?? isGuest,
      hasOnboarded: overrides?.hasOnboarded ?? hasOnboarded,
      profile: activeProf,
      masjids,
      community: compactCommunity,
      alerts: alerts.slice(0, 40),
      readAlertIds,
    };
  };

  // Debounced, idle-deferred persistence so JSON serialization never stalls scrolling or typing
  useEffect(() => {
    if (!isHydrated) return;
    return scheduleIdlePersistence(950, () => {
      AsyncStorage.setItem(STORAGE_KEY, safeJsonStringify(buildCorePayload())).catch(() => {});
    });
  }, [
    isHydrated,
    pledgeAccepted,
    googleUser,
    isGuest,
    isDark,
    hasOnboarded,
    profile,
    masjids,
    community,
    alerts,
    readAlertIds,
  ]);

  // Separate debounced persistence for chats so heavy audio/image base64 never stalls UI/core cache
  useEffect(() => {
    if (!isHydrated) return;
    return scheduleIdlePersistence(1250, () => {
      const recentChats = filterActiveChats(chats, Date.now()).slice(-60);
      AsyncStorage.setItem(CHAT_CACHE_KEY, safeJsonStringify(recentChats, '[]')).catch(() => {});
    });
  }, [isHydrated, chats]);

  const activeMasjid = useMemo(
    () => masjids.find((m) => m.id === profile.masjidId) || masjids[0] || STARTER_MASJIDS[0],
    [masjids, profile.masjidId]
  );

  useEffect(() => {
    const uid = authUidRef.current || firebaseUidRef.current;
    if (!uid || (!googleUser && !isGuest)) return;
    let alive = true;
    const activeProfileId = profile.id && profile.id !== 'znshami' ? profile.id : uid;
    registerForNativePushTokenAsync()
      .then((res) => {
        if (!res || !alive) return;
        syncPushTokenIfNeeded(uid, activeProfileId, res.token, res.platform);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [googleUser?.uid, isGuest, hasOnboarded, profile.id, syncPushTokenIfNeeded]);

  // Keep daily Jamaat reminders & Auto Prayer Silence synced
  useEffect(() => {
    syncDailyJamaatReminders(activeMasjid, profile.jamaatRemindersEnabled).catch(() => {});
  }, [activeMasjid, profile.jamaatRemindersEnabled]);

  const minuteKey = Math.floor(now.getTime() / 60_000);
  const refNow = useMemo(() => new Date(minuteKey * 60_000 || Date.now()), [minuteKey]);

  const activePrayerSilenceKey = useMemo(() => {
    if (!profile.autoSilentDuringPrayer) return null;
    return getActivePrayerSilenceWindow(activeMasjid, refNow)?.prayer ?? null;
  }, [activeMasjid, profile.autoSilentDuringPrayer, refNow]);

  useEffect(() => {
    const enabled = Boolean(profile.autoSilentDuringPrayer);
    syncAutoPrayerSilence(activeMasjid, enabled).catch(() => {});
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncAutoPrayerSilence(activeMasjid, enabled).catch(() => {});
      }
    });
    return () => sub.remove();
  }, [activeMasjid, profile.autoSilentDuringPrayer, activePrayerSilenceKey]);

  const theme = isDark ? DARK_THEME : LIGHT_THEME;
  const toggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  const mergedCommunity = useMemo(() => {
    return sanitizeRealCommunity(community, profile, hasOnboarded, minuteKey * 60_000 || Date.now());
  }, [community, profile, hasOnboarded, minuteKey]);

  const stats = useMemo(() => computeUserStats(profile, refNow), [profile, refNow]);
  const mySeasonRank = useMemo(() => computeSeasonalRank(profile, refNow), [profile, refNow]);
  const activeChats = useMemo(
    () => filterActiveChats(chats, minuteKey * 60_000 || Date.now()),
    [chats, minuteKey]
  );

  // Ensure every user gets a fixed one-time 15-day avatar trial start timestamp,
  // and re-lock expired trial/season avatars cleanly back to starter when rank is lower.
  useEffect(() => {
    if (!isHydrated || !hasOnboarded) return;
    if (!profile.avatarTrialStartedAt) {
      const seeded: UserProfile = { ...profile, avatarTrialStartedAt: Date.now() };
      profileRef.current = seeded;
      setProfile(seeded);
      upsertNfUser(seeded).catch(() => {});
      return;
    }
    if (
      !isAdmin &&
      !isSeasonalAvatarUnlocked(
        profile.emblemId,
        mySeasonRank.tierIndex,
        profile.avatarTrialStartedAt,
        now.getTime(),
        false
      )
    ) {
      const resetProfile: UserProfile = { ...profile, emblemId: 'hilal_star' };
      profileRef.current = resetProfile;
      setProfile(resetProfile);
      upsertNfUser(resetProfile).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, hasOnboarded, isAdmin, profile.emblemId, profile.avatarTrialStartedAt, mySeasonRank.tierIndex, minuteKey]);

  const leaderboardUserCacheRef = useRef<
    WeakMap<UserProfile, { minuteKey: number; base: Omit<LeaderboardEntry, 'isCurrentUser' | 'online'> }>
  >(new WeakMap());

  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    const cache = leaderboardUserCacheRef.current;
    return mergedCommunity
      .map((u) => {
        let cached = cache.get(u);
        if (!cached || cached.minuteKey !== minuteKey) {
          const s = computeUserStats(u, refNow);
          cached = {
            minuteKey,
            base: {
              id: u.id,
              name: u.name,
              age: u.age,
              emblemId: u.emblemId,
              avatarTrialStartedAt: u.avatarTrialStartedAt ?? u.createdAt,
              weeklyPoints: s.weeklyPoints,
              prevWeeklyPoints: s.prevWeeklyPoints,
              monthlyPoints: s.monthlyPoints,
              prevMonthlyPoints: s.prevMonthlyPoints,
              allTimePoints: s.allTimePoints,
              tasbihFullCount: s.allTimeTasbihFull,
              dhikrCount: s.allTimeDhikr,
              streak: s.currentStreak,
              goldCrescentUnlocked: s.goldCrescentUnlocked,
              seasonalRank: computeSeasonalRank(u, refNow),
              masjidProofs: u.masjidProofs,
            },
          };
          cache.set(u, cached);
        }
        return {
          ...cached.base,
          online: Boolean(u.online) || u.id === profile.id,
          isCurrentUser: u.id === profile.id,
          isAdmin: isAdminUser(u.email, u.isGuest),
          goldCrescentUnlocked: cached.base.goldCrescentUnlocked || isAdminUser(u.email, u.isGuest),
          seasonalRank: cached.base.seasonalRank,
        };
      })
      .sort(
        (a, b) =>
          b.weeklyPoints - a.weeklyPoints ||
          b.prevWeeklyPoints - a.prevWeeklyPoints ||
          b.allTimePoints - a.allTimePoints
      );
  }, [mergedCommunity, minuteKey, refNow, profile.id]);

  const userRank = useMemo(() => {
    const idx = leaderboard.findIndex((e) => e.isCurrentUser);
    return idx >= 0 ? idx + 1 : 1;
  }, [leaderboard]);

  const todayKey = toDateKey(now);
  const todayPendingCount = useMemo(() => {
    const todayLog = profile.logs?.[todayKey];
    return PRAYER_ORDER.filter((p) => {
      const st = todayLog?.prayers?.[p];
      if (st && st !== 'pending') return false;
      return hasPrayerTimePassed(activeMasjid, p, now);
    }).length;
  }, [profile.logs, todayKey, activeMasjid, now]);

  const updateProfile = async (patch: Partial<UserProfile>) => {
    const ts = Date.now();
    lastLocalMutationAtRef.current = ts;
    const prev = profileRef.current;
    const next: UserProfile = {
      ...prev,
      ...patch,
      lastActiveAt: ts,
      online: true,
    };
    profileRef.current = next;
    setProfile(next);
    setCommunity((prevList) =>
      prevList.some((u) => u.id === next.id)
        ? prevList.map((u) => (u.id === next.id ? next : u))
        : [...prevList, next]
    );
    if (hasOnboardedRef.current && !isGuestRef.current && firebaseUidRef.current) {
      await upsertNfUser(next).catch(() => {});
    }
  };

  const updatePrayerStatus = async (
    dateKey: string,
    prayer: PrayerName,
    status: PrayerStatus
  ) => {
    const curr = profileRef.current;
    HapticManager.setEnabled(curr.chatHapticsEnabled ?? true);
    HapticManager.threshold();
    const prevLogs = curr.logs || {};
    const prevDay = prevLogs[dateKey] || { date: dateKey, prayers: {} };
    // Always store explicit status (including 'pending') so Firestore merge overwrites prior value cleanly
    const nextPrayers = { ...prevDay.prayers, [prayer]: status };
    const nextLogs = {
      ...prevLogs,
      [dateKey]: { ...prevDay, date: dateKey, prayers: nextPrayers },
    };
    await updateProfile({ logs: nextLogs });
  };

  const setFridaySurahStatus = async (
    dateKey: string,
    completed: boolean,
    surahName: string
  ) => {
    const curr = profileRef.current;
    HapticManager.setEnabled(curr.chatHapticsEnabled ?? true);
    HapticManager.toggle(completed);
    const prevLogs = curr.logs || {};
    const prevDay = prevLogs[dateKey] || { date: dateKey, prayers: {} };
    // Always write explicit boolean so Firestore merge overwrites true -> false cleanly
    const nextLogs = {
      ...prevLogs,
      [dateKey]: {
        ...prevDay,
        date: dateKey,
        fridaySurahCompleted: completed,
        fridaySurahName: surahName,
      },
    };
    await updateProfile({ logs: nextLogs });
  };

  const uploadMasjidProofPhoto = async (imageDataUrl: string) => {
    const curr = profileRef.current;
    if (!imageDataUrl) return;
    HapticManager.setEnabled(curr.chatHapticsEnabled ?? true);
    HapticManager.success();
    const ts = Date.now();
    const dNow = new Date(ts);
    const proofDateKey = toDateKey(dNow);
    const activeM =
      masjids.find((m) => m.id === curr.masjidId) || masjids[0] || STARTER_MASJIDS[0];
    const newPhoto: MasjidProofPhoto = {
      id: `proof-${curr.id}-${ts}`,
      dateKey: proofDateKey,
      masjidId: activeM.id,
      masjidName: activeM.name,
      imageDataUrl,
      createdAt: ts,
    };
    const nextProofs = pruneOldAndCapProofs([newPhoto, ...(curr.masjidProofs || [])], dNow, 10);
    await updateProfile({ masjidProofs: nextProofs });

    const notif: AppNotification = {
      id: `notif-proof-${curr.id}-${ts}`,
      type: 'proof',
      title: `${curr.name} uploaded Masjid Proof`,
      detail: `${activeM.name} timing board (${proofDateKey})`,
      actorId: curr.id,
      actorName: curr.name,
      target: 'ranks',
      createdAt: ts,
    };
    pushNfNotification(notif).catch(() => {});
  };

  const deleteMasjidProofPhoto = async (photoId: string) => {
    const curr = profileRef.current;
    const prevProofs = curr.masjidProofs || [];
    const nextProofs = prevProofs.filter((p) => p.id !== photoId);
    await updateProfile({ masjidProofs: nextProofs });
  };

  const toggleDailyChallenge = async (
    dateKey: string,
    challengeId: string,
    completed: boolean
  ) => {
    const curr = profileRef.current;
    HapticManager.setEnabled(curr.chatHapticsEnabled ?? true);
    HapticManager.toggle(completed);
    const prevLogs = curr.logs || {};
    const prevDay = prevLogs[dateKey] || { date: dateKey, prayers: {} };
    const existing = prevDay.completedChallenges || [];
    const nextChallenges = completed
      ? Array.from(new Set([...existing, challengeId]))
      : existing.filter((id) => id !== challengeId);
    const nextLogs = {
      ...prevLogs,
      [dateKey]: {
        ...prevDay,
        date: dateKey,
        completedChallenges: nextChallenges,
      },
    };
    await updateProfile({ logs: nextLogs });
  };

  const markAllPendingToday = async () => {
    const curr = profileRef.current;
    HapticManager.setEnabled(curr.chatHapticsEnabled ?? true);
    HapticManager.success();
    const prevLogs = curr.logs || {};
    const prevDay = prevLogs[todayKey] || { date: todayKey, prayers: {} };
    const nextPrayers = { ...prevDay.prayers };
    for (const p of PRAYER_ORDER) {
      if (
        (!nextPrayers[p] || nextPrayers[p] === 'pending') &&
        hasPrayerTimePassed(activeMasjid, p, now)
      ) {
        nextPrayers[p] = 'prayed';
      }
    }
    await updateProfile({
      logs: { ...prevLogs, [todayKey]: { ...prevDay, date: todayKey, prayers: nextPrayers } },
    });
  };

  const setSelectedMasjidId = async (id: string) => {
    await updateProfile({ masjidId: id });
  };

  const broadcastCommunityNotification = async (notif: AppNotification) => {
    knownNotifIdsRef.current?.add(notif.id);
    notifiedAlertIdsRef.current.add(notif.id);
    setAlerts((prev) => selectTopNotifications([notif, ...prev], 45));
    await pushNfNotification(notif).catch(() => {});
  };

  const addMasjid = async (masjid: Masjid) => {
    const actor = profileRef.current;
    const cleanMasjid: Masjid = { ...masjid, deleted: false };
    deletedMasjidIdsRef.current.delete(cleanMasjid.id);
    pendingLocalMasjidsRef.current.set(cleanMasjid.id, cleanMasjid);
    setMasjids((prev) => [...prev.filter((m) => m.id !== cleanMasjid.id), cleanMasjid]);
    await updateProfile({ masjidId: cleanMasjid.id });
    await upsertNfMasjid(cleanMasjid).catch(() => {});
    const ts = Date.now();
    await broadcastCommunityNotification({
      id: `notif-masjid-add-${cleanMasjid.id}-${ts}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'masjid',
      masjidAction: 'added',
      title: `New Masjid Added: ${cleanMasjid.name}`,
      detail: `${actor.name} added ${cleanMasjid.name}${cleanMasjid.scheduleDate ? ` · Schedule: ${cleanMasjid.scheduleDate}` : ` · ${cleanMasjid.city || 'Community'}`}`,
      actorId: actor.id,
      actorName: actor.name,
      target: 'timings',
      createdAt: ts,
    });
  };

  const updateMasjid = async (masjid: Masjid) => {
    const actor = profileRef.current;
    const cleanMasjid: Masjid = { ...masjid, deleted: false };
    deletedMasjidIdsRef.current.delete(cleanMasjid.id);
    pendingLocalMasjidsRef.current.set(cleanMasjid.id, cleanMasjid);
    setMasjids((prev) => prev.map((m) => (m.id === cleanMasjid.id ? cleanMasjid : m)));
    await upsertNfMasjid(cleanMasjid).catch(() => {});
    const ts = Date.now();
    await broadcastCommunityNotification({
      id: `notif-masjid-upd-${cleanMasjid.id}-${ts}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'masjid',
      masjidAction: 'updated',
      title: `Masjid Updated: ${cleanMasjid.name}`,
      detail: `${actor.name} updated ${cleanMasjid.name}${cleanMasjid.scheduleDate ? ` · Date: ${cleanMasjid.scheduleDate}` : ' · Timings & notice board'}`,
      actorId: actor.id,
      actorName: actor.name,
      target: 'timings',
      createdAt: ts,
    });
  };

  const removeMasjid = async (masjid: Masjid) => {
    const remaining = masjidsRef.current.filter((m) => m.id !== masjid.id);
    if (remaining.length === 0) return;

    const actor = profileRef.current;
    deletedMasjidIdsRef.current.add(masjid.id);
    pendingLocalMasjidsRef.current.delete(masjid.id);
    setMasjids(remaining);

    if (profileRef.current.masjidId === masjid.id) {
      await updateProfile({ masjidId: remaining[0].id });
    }

    const isStarter = STARTER_MASJIDS.some((s) => s.id === masjid.id);
    if (isStarter) {
      await markNfMasjidDeleted(masjid).catch(() => {});
    } else {
      await deleteNfMasjid(masjid.id).catch(() => {});
    }

    const ts = Date.now();
    await broadcastCommunityNotification({
      id: `notif-masjid-del-${masjid.id}-${ts}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'masjid',
      masjidAction: 'removed',
      title: `Masjid Removed: ${masjid.name}`,
      detail: `${actor.name} removed ${masjid.name} (${masjid.city || 'Community'})`,
      actorId: actor.id,
      actorName: actor.name,
      target: 'timings',
      createdAt: ts,
    });
  };

  const dispatchChatMessageToServer = useCallback(async (msg: ChatMessage, senderName: string) => {
    try {
      await sendNfChatMessage(msg);
      setChats((prev) =>
        prev.map((m) => (m.id === msg.id && m.deliveryStatus ? { ...m, deliveryStatus: undefined } : m))
      );
      lastTypingSentAtRef.current = 0;
      patchNfUserFields(msg.senderId, { typingTo: null, typingAt: 0 }).catch(() => {});

      const wallNow = Date.now();
      const notif: AppNotification = {
        id: `notif-${wallNow}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'chat',
        title: `${senderName} sent a message in Community Chat`,
        detail: msg.text || (msg.audioDataUrl ? '🎤 Voice message' : '📷 Shared a photo'),
        actorId: msg.senderId,
        actorName: senderName,
        target: 'community',
        createdAt: wallNow,
      };
      knownNotifIdsRef.current?.add(notif.id);
      pushNfNotification(notif).catch(() => {});
      void triggerCommunityChatPushNotification({
        messageId: msg.id,
        senderProfileId: msg.senderId,
        senderName,
        text: msg.text,
        hasImage: Boolean(msg.imageDataUrl),
        hasAudio: Boolean(msg.audioDataUrl),
        replyToSenderId: msg.replyTo?.senderId,
        replyToSenderName: msg.replyTo?.senderName,
      });
    } catch {
      setChats((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, deliveryStatus: 'failed' } : m))
      );
    }
  }, []);

  const sendChatMessage = useCallback(
    async ({
      text,
      imageDataUrl,
      audioDataUrl,
      audioDurationSec,
      replyTo,
    }: {
      text?: string;
      imageDataUrl?: string;
      audioDataUrl?: string;
      audioDurationSec?: number;
      replyTo?: ChatMessage['replyTo'];
    }) => {
      const clean = (text || '').trim();
      if (!clean && !imageDataUrl && !audioDataUrl) return;
      const mod = myModerationRef.current;
      if (mod.isBlockedFromApp || mod.isMutedInChat) {
        throw new Error(
          mod.reason ||
            'You are muted in Community Chat. Contact Admin on WhatsApp (administrator).'
        );
      }
      const cfg = moderationConfigRef.current;
      if (cfg.autoFilterEnabled && clean) {
        const res = filterAbusiveMessage(clean, cfg.customBlockedWords);
        if (res.flagged) {
          if (cfg.autoWarnOnFilter) {
            setLocalFilterWarning({
              message:
                res.reason || 'Abusive or inappropriate language is not allowed in NoorFlow.',
              at: Date.now(),
            });
          }
          throw new Error(
            res.reason || 'Abusive language is not allowed in NoorFlow Community Chat.'
          );
        }
      }
      const sender = profileRef.current;
      // Anchor optimistic timestamp strictly after every currently visible message
      const maxSeenOrderTs = chatsRef.current.reduce(
        (mx, m) => Math.max(mx, m.serverCreatedAt ?? m.createdAt ?? 0),
        0
      );
      const wallNow = Date.now();
      const ts = Math.max(wallNow, maxSeenOrderTs + 1);
      const msg: ChatMessage = {
        id: `msg-${ts}-${Math.random().toString(36).slice(2, 7)}`,
        threadId: 'public',
        senderId: sender.id,
        recipientId: 'public',
        text: clean,
        ...(imageDataUrl ? { imageDataUrl } : {}),
        ...(audioDataUrl ? { audioDataUrl } : {}),
        ...(audioDurationSec ? { audioDurationSec } : {}),
        ...(replyTo ? { replyTo } : {}),
        seenBy: { [sender.id]: ts },
        createdAt: ts,
        expiresAt: computeChatExpiresAt(ts),
        deliveryStatus: 'sending',
      };
      knownChatIdsRef.current?.add(msg.id);
      notifiedChatIdsRef.current.add(msg.id);
      setChats((prev) => [...prev, msg].sort(compareChatMessages));
      void dispatchChatMessageToServer(msg, sender.name);
    },
    [dispatchChatMessageToServer]
  );

  const retryChatMessage = useCallback(
    async (failedMsg: ChatMessage) => {
      const sender = profileRef.current;
      const retryMsg: ChatMessage = { ...failedMsg, deliveryStatus: 'sending' };
      setChats((prev) => prev.map((m) => (m.id === failedMsg.id ? retryMsg : m)));
      await dispatchChatMessageToServer(retryMsg, sender.name);
    },
    [dispatchChatMessageToServer]
  );

  const editChatMessage = useCallback(async (messageId: string, newText: string) => {
    const clean = newText.trim();
    if (!clean) return;
    const mod = myModerationRef.current;
    if (mod.isBlockedFromApp || mod.isMutedInChat) {
      throw new Error(
        mod.reason ||
          'You are muted in Community Chat. Contact Admin on WhatsApp (administrator).'
      );
    }
    const cfg = moderationConfigRef.current;
    if (cfg.autoFilterEnabled) {
      const res = filterAbusiveMessage(clean, cfg.customBlockedWords);
      if (res.flagged) {
        throw new Error(
          res.reason || 'Abusive language is not allowed in NoorFlow Community Chat.'
        );
      }
    }
    const editedAt = Date.now();
    setChats((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, text: clean, editedAt } : m))
    );
    await editNfChatMessage(messageId, clean).catch(() => {});
  }, []);

  const validateChatText = useCallback((text: string) => {
    const mod = myModerationRef.current;
    if (mod.isBlockedFromApp || mod.isMutedInChat) {
      return {
        ok: false,
        reason:
          mod.reason ||
          'You are muted in Community Chat. Contact Admin on WhatsApp (administrator).',
      };
    }
    const clean = (text || '').trim();
    const cfg = moderationConfigRef.current;
    if (cfg.autoFilterEnabled && clean) {
      const res = filterAbusiveMessage(clean, cfg.customBlockedWords);
      if (res.flagged) {
        if (cfg.autoWarnOnFilter) {
          setLocalFilterWarning({
            message:
              res.reason || 'Abusive or inappropriate language is not allowed in NoorFlow.',
            at: Date.now(),
          });
        }
        return {
          ok: false,
          reason: res.reason || 'Abusive language is not allowed in NoorFlow Community Chat.',
        };
      }
    }
    return { ok: true };
  }, []);

  const submitChatReport = useCallback(
    async (msg: ChatMessage, senderName: string, reason: string) => {
      const reporter = profileRef.current;
      if (isGuestRef.current || !reporter.id || reporter.id.startsWith('guest-')) {
        throw new Error('Please sign in with Google to report a message.');
      }
      const ts = Date.now();
      const report: ChatReport = {
        id: `rep-${ts}-${Math.random().toString(36).slice(2, 6)}`,
        messageId: msg.id,
        messageText: (msg.text || (msg.audioDataUrl ? '🎤 Voice message' : '📷 Photo')).slice(
          0,
          400
        ),
        hasMedia: Boolean(msg.imageDataUrl || msg.audioDataUrl),
        senderId: msg.senderId,
        senderName: senderName || 'Member',
        reporterId: reporter.id,
        reporterName: reporter.name || 'Member',
        reason: reason.trim() || 'Inappropriate / Abusive behavior',
        status: 'open',
        createdAt: ts,
      };
      await createNfChatReport(report);
      if (isAdminRef.current) {
        setReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)]);
      }
    },
    []
  );

  const markChatsSeen = useCallback(async (messageIds: string[]) => {
    const viewerId = profileIdRef.current;
    if (
      !viewerId ||
      viewerId === 'znshami' ||
      viewerId.startsWith('guest-') ||
      isGuestRef.current ||
      !hasOnboardedRef.current ||
      messageIds.length === 0
    ) {
      return;
    }
    const targetSet = new Set(messageIds);
    const idsToWrite = getUnseenIncomingChatIds(
      chatsRef.current.filter((m) => targetSet.has(m.id)),
      viewerId
    );
    if (idsToWrite.length === 0) return;
    const seenAt = Date.now();
    setChats((prev) => markMessagesSeenLocally(prev, idsToWrite, viewerId, seenAt));
    await markNfChatsSeen(idsToWrite, viewerId, seenAt).catch(() => {});
  }, []);

  const clearChatForMe = useCallback(async () => {
    await updateProfile({ chatClearedAt: Date.now() });
  }, []);

  // Throttled typing indicator (max 1 write per 2.4s instead of every keystroke!)
  const setTypingStatus = useCallback((target: string | null) => {
    const uid = profileIdRef.current;
    if (!uid || uid === 'znshami' || uid.startsWith('guest-')) return;
    const nowTs = Date.now();
    if (target) {
      if (nowTs - lastTypingSentAtRef.current < 2400) return;
      lastTypingSentAtRef.current = nowTs;
    } else {
      if (lastTypingSentAtRef.current === 0) return;
      lastTypingSentAtRef.current = 0;
    }
    patchNfUserFields(uid, {
      typingTo: target,
      typingAt: target ? nowTs : 0,
    }).catch(() => {});
  }, []);

  const alertsWithRead = useMemo(
    () =>
      alerts
        .filter((a) => a.type !== 'chat' || a.actorId !== profile.id)
        .map((a) => ({
          ...a,
          read: a.actorId === profile.id || Boolean(readAlertIds[a.id]) || Boolean(a.read),
        })),
    [alerts, readAlertIds, profile.id]
  );

  const unreadAlertCount = useMemo(
    () => alertsWithRead.filter((a) => !a.read).length,
    [alertsWithRead]
  );

  const activeBroadcast = useMemo(() => {
    const maxAgeMs = 14 * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - maxAgeMs;
    const candidates = alerts
      .filter(
        (a) =>
          isAdminBroadcastNotification(a) &&
          !dismissedBroadcastIds[a.id] &&
          (a.createdAt || 0) >= cutoff
      )
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return candidates[0] || null;
  }, [alerts, dismissedBroadcastIds]);

  const dismissBroadcast = useCallback((id: string) => {
    if (!id) return;
    setDismissedBroadcastIds((prev) => {
      if (prev[id]) return prev;
      const next = { ...prev, [id]: true };
      AsyncStorage.setItem(DISMISSED_BROADCASTS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setReadAlertIds((prev) => {
      const map: Record<string, boolean> = { ...prev };
      for (const a of alerts) map[a.id] = true;
      return map;
    });
  }, [alerts]);

  const handleSetAlertsOpen = useCallback((open: boolean) => {
    setAlertsOpen(open);
  }, []);

  const toggleAlerts = useCallback(() => {
    setAlertsOpen((prev) => !prev);
  }, []);

  const openCheckIn = useCallback((dateKey: string, prayer: PrayerName) => {
    setCheckInTarget({ dateKey, prayer });
  }, []);

  const lastGenieTapRef = useRef<{ target: string; at: number }>({ target: '', at: 0 });
  const modalOpenSnapshotRef = useRef({
    tasbih: false,
    challenges: false,
    ranking: false,
    chat: false,
  });
  modalOpenSnapshotRef.current = {
    tasbih: tasbihModalOpen,
    challenges: challengesModalOpen,
    ranking: rankingModalOpen,
    chat: chatModalOpen,
  };

  const setTasbihModalOpen = useCallback((open: boolean) => {
    if (open) {
      setTasbihGenieOrigin(null);
      setTasbihGenieKey(0);
    }
    setTasbihModalOpenState(open);
  }, []);

  const setChallengesModalOpen = useCallback((open: boolean) => {
    if (open) {
      setChallengesGenieOrigin(null);
      setChallengesGenieKey(0);
    }
    setChallengesModalOpenState(open);
  }, []);

  const setRankingModalOpen = useCallback((open: boolean) => {
    if (open) {
      setRankingGenieOrigin(null);
      setRankingGenieKey(0);
    }
    setRankingModalOpenState(open);
  }, []);

  const setChatModalOpen = useCallback((open: boolean) => {
    if (open) {
      setChatGenieOrigin(null);
      setChatGenieKey(0);
    }
    setChatModalOpenState(open);
  }, []);

  const openModalWithGenie = useCallback(
    (target: GenieModalTarget, origin: GenieOriginRect | null) => {
      const nowMs = Date.now();
      const prev = lastGenieTapRef.current;
      if (prev.target === target && nowMs - prev.at < 260) return;
      if (modalOpenSnapshotRef.current[target]) return;
      lastGenieTapRef.current = { target, at: nowMs };

      if (target === 'tasbih') {
        setTasbihGenieOrigin(origin);
        setTasbihGenieKey((k) => k + 1);
        setTasbihModalOpenState(true);
      } else if (target === 'challenges') {
        setChallengesGenieOrigin(origin);
        setChallengesGenieKey((k) => k + 1);
        setChallengesModalOpenState(true);
      } else if (target === 'ranking') {
        setRankingGenieOrigin(origin);
        setRankingGenieKey((k) => k + 1);
        setRankingModalOpenState(true);
      } else {
        setChatGenieOrigin(origin);
        setChatGenieKey((k) => k + 1);
        setChatModalOpenState(true);
      }
    },
    []
  );

  const openTimingsWithGenie = useCallback((origin: GenieOriginRect | null) => {
    const nowMs = Date.now();
    const prev = lastGenieTapRef.current;
    if (prev.target === 'timings' && nowMs - prev.at < 260) return;
    lastGenieTapRef.current = { target: 'timings', at: nowMs };
    setTimingsGenieOrigin(origin);
    setTimingsGenieKey((k) => k + 1);
    setActiveTab('timings');
  }, []);

  const closeCheckIn = useCallback(() => {
    setCheckInTarget(null);
  }, []);

  const openTasbihPrompt = useCallback((_prayer: PrayerName, _mode: 'Jamaat' | 'Qaza') => {
    // Post-prayer Tasbih popup intentionally disabled after prayer slide check-in
    setTasbihPrompt(null);
  }, []);

  const closeTasbihPrompt = useCallback(() => {
    setTasbihPrompt(null);
  }, []);

  const clearPendingTasbihTimer = () => {
    if (tasbihFlushTimerRef.current) {
      clearTimeout(tasbihFlushTimerRef.current);
      tasbihFlushTimerRef.current = null;
    }
  };

  const flushTasbihUpdates = async () => {
    clearPendingTasbihTimer();
    if (!tasbihDirtyRef.current) return;
    tasbihDirtyRef.current = false;
    const snapshot = profileRef.current;
    lastLocalMutationAtRef.current = snapshot.lastActiveAt || Date.now();
    setProfile(snapshot);
    if (!isGuestRef.current && firebaseUidRef.current) {
      await upsertNfUser(snapshot).catch(() => {});
    }
  };

  const incrementTasbih = (phrase: TasbihPhrase, completedCycle = false) => {
    const curr = profileRef.current;
    const prevT = curr.tasbih;
    const isNewDay = prevT.lastActiveDate !== todayKey;
    const nextCounts = {
      ...prevT.counts,
      [phrase]: (prevT.counts[phrase] || 0) + 1,
    };
    const nextTodayDhikr = (isNewDay ? 0 : prevT.todayDhikr) + 1;
    const nextTodayFull = (isNewDay ? 0 : prevT.todayTasbihFull) + (completedCycle ? 1 : 0);
    const nextTasbih = {
      ...prevT,
      activePhrase: phrase,
      counts: nextCounts,
      todayDhikr: nextTodayDhikr,
      todayTasbihFull: nextTodayFull,
      allTimeDhikr: prevT.allTimeDhikr + 1,
      allTimeTasbihFull: prevT.allTimeTasbihFull + (completedCycle ? 1 : 0),
      lastActiveDate: todayKey,
    };
    const prevLogs = curr.logs || {};
    const prevDay = prevLogs[todayKey] || { date: todayKey, prayers: {} };
    const nextLogs = {
      ...prevLogs,
      [todayKey]: {
        ...prevDay,
        date: todayKey,
        dhikrToday: nextTodayDhikr,
        tasbihFullToday: nextTodayFull,
      },
    };
    const ts = Date.now();
    lastLocalMutationAtRef.current = ts;
    profileRef.current = {
      ...curr,
      tasbih: nextTasbih,
      logs: nextLogs,
      lastActiveAt: ts,
      online: true,
    };
    tasbihDirtyRef.current = true;
    // Defer heavy full-context re-render + Firestore write until rapid tap burst pauses (<1ms tap cost)
    clearPendingTasbihTimer();
    if (completedCycle) {
      void flushTasbihUpdates();
    } else {
      tasbihFlushTimerRef.current = setTimeout(() => {
        void flushTasbihUpdates();
      }, 280);
    }
  };

  const completeTasbihRound = async () => {
    clearPendingTasbihTimer();
    tasbihDirtyRef.current = false;
    const curr = profileRef.current;
    HapticManager.setEnabled(curr.chatHapticsEnabled ?? true);
    HapticManager.success();
    const prevT = curr.tasbih;
    const isNewDay = prevT.lastActiveDate !== todayKey;
    const nextTodayFull = (isNewDay ? 0 : prevT.todayTasbihFull) + 1;
    const nextTodayDhikr = isNewDay ? 0 : prevT.todayDhikr;
    const nextTasbih = {
      ...prevT,
      activePhrase: 'subhanallah' as TasbihPhrase,
      counts: { subhanallah: 0, alhamdulillah: 0, allahuakbar: 0, astaghfirullah: 0 },
      todayDhikr: nextTodayDhikr,
      todayTasbihFull: nextTodayFull,
      allTimeTasbihFull: prevT.allTimeTasbihFull + 1,
      lastActiveDate: todayKey,
    };
    const prevLogs = curr.logs || {};
    const prevDay = prevLogs[todayKey] || { date: todayKey, prayers: {} };
    const nextLogs = {
      ...prevLogs,
      [todayKey]: {
        ...prevDay,
        date: todayKey,
        tasbihFullToday: nextTodayFull,
      },
    };
    await updateProfile({ tasbih: nextTasbih, logs: nextLogs });
  };

  const resetTasbihCounts = () => {
    clearPendingTasbihTimer();
    tasbihDirtyRef.current = false;
    updateProfile({
      tasbih: {
        ...profileRef.current.tasbih,
        activePhrase: 'subhanallah',
        counts: { subhanallah: 0, alhamdulillah: 0, allahuakbar: 0, astaghfirullah: 0 },
      },
    }).catch(() => {});
  };

  const togglePlannerItem = async (itemId: string) => {
    const prevPlanner = profileRef.current.planner || {};
    const dayItems = prevPlanner[todayKey] || [];
    const nextItems = dayItems.includes(itemId)
      ? dayItems.filter((i) => i !== itemId)
      : [...dayItems, itemId];
    await updateProfile({ planner: { ...prevPlanner, [todayKey]: nextItems } });
  };

  const addReflection = async (mood: string, gratitude: string, intention: string) => {
    const prevRef = profileRef.current.reflections || {};
    await updateProfile({
      reflections: {
        ...prevRef,
        [todayKey]: { mood, gratitude, intention, updatedAt: Date.now() },
      },
    });
  };

  const continueAsGuest = async () => {
    const ts = Date.now();
    lastLocalMutationAtRef.current = ts;
    const starter = createStarterProfile(`guest-${ts}`);
    const guestProfile: UserProfile = {
      ...starter,
      id: `guest-${ts}`,
      name: '',
      age: 18,
      masjidId: masjidsRef.current[0]?.id || 'masjid-chandwarah',
      emblemId: 'hilal_star',
      isGuest: true,
      createdAt: ts,
      lastActiveAt: ts,
      avatarTrialStartedAt: ts,
      online: true,
    };
    firebaseUidRef.current = null;
    googleUserRef.current = null;
    isGuestRef.current = true;
    hasOnboardedRef.current = false;
    pledgePersistedRef.current = true;
    profileRef.current = guestProfile;
    profileIdRef.current = guestProfile.id;

    setGoogleUser(null);
    setIsGuest(true);
    setProfile(guestProfile);
    setHasOnboarded(false);
    setPledgeAccepted(true);

    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        buildCorePayload({
          pledgeAccepted: true,
          isGuest: true,
          hasOnboarded: false,
          profile: guestProfile,
        })
      )
    ).catch(() => {});

    // Attempt read-only anonymous Firebase session for live community/masjid reads if enabled by rules
    if (!signInTransitionRef.current) {
      signInFirebaseAnonymously().catch(() => {});
    }
  };

  const exitGuestMode = async () => {
    await clearLocalSessionState(true);
  };

  const signInWithGoogleAccount = async (): Promise<{
    restored: boolean;
    mergedFromGuest: boolean;
    name: string;
  }> => {
    signInTransitionRef.current = true;
    const wasGuest = isGuestRef.current;
    const guestSnapshot = wasGuest ? profileRef.current : null;
    try {
      const nativeRes = await promptNativeGoogleSignIn(GOOGLE_WEB_CLIENT_ID);
      const fbUser = await signInFirebaseWithGoogleIdToken(nativeRes.idToken);
      const mergedAuthUser: FirebaseAuthUserInfo = {
        uid: fbUser.uid,
        email: fbUser.email || nativeRes.email || null,
        displayName: fbUser.displayName || nativeRes.displayName || null,
        isAnonymous: false,
      };
      firebaseUidRef.current = mergedAuthUser.uid;
      let cloudLookupError: unknown = null;
      let cloudExisting: UserProfile | null = null;
      try {
        cloudExisting = await fetchNfUserByUidOrEmail(
          mergedAuthUser.uid,
          mergedAuthUser.email
        );
      } catch (lookupErr) {
        cloudLookupError = lookupErr;
      }
      if (!cloudExisting) {
        cloudExisting = findMatchingUserRecord(
          communityRef.current,
          mergedAuthUser.uid,
          mergedAuthUser.email
        );
      }
      if (!cloudExisting && cloudLookupError) {
        await signOutFirebase().catch(() => {});
        firebaseUidRef.current = null;
        throw cloudLookupError instanceof Error
          ? cloudLookupError
          : new Error(
              'Unable to verify your cloud account right now. Please check your internet connection and try again.'
            );
      }
      const ts = Date.now();
      lastLocalMutationAtRef.current = ts;
      const resolved = resolveProfileAfterGoogleSignIn(
        mergedAuthUser,
        cloudExisting,
        createStarterProfile,
        ts,
        guestSnapshot
      );

      profileRef.current = resolved.profile;
      profileIdRef.current = resolved.profile.id;
      hasOnboardedRef.current = resolved.hasOnboarded;
      isGuestRef.current = false;
      googleUserRef.current = mergedAuthUser;

      setIsGuest(false);
      setProfile(resolved.profile);
      setHasOnboarded(resolved.hasOnboarded);
      setGoogleUser(mergedAuthUser);
      setAuthChecked(true);
      pledgePersistedRef.current = true;

      // Persist resolved auth/onboarding state immediately so restarts never regress
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(
          buildCorePayload({
            pledgeAccepted: true,
            isGuest: false,
            hasOnboarded: resolved.hasOnboarded,
            profile: resolved.profile,
          })
        )
      ).catch(() => {});

      if (resolved.hasOnboarded) {
        void (async () => {
          await upsertNfUser(resolved.profile).catch(() => {});
          for (const pendingM of pendingLocalMasjidsRef.current.values()) {
            upsertNfMasjid(pendingM).catch(() => {});
          }
          if (wasGuest && !resolved.restored) {
            await broadcastCommunityNotification({
              id: `notif-member-${resolved.profile.id}-${ts}-${Math.random().toString(36).slice(2, 5)}`,
              type: 'member',
              title: `New Member Joined: ${resolved.profile.name}`,
              detail: `${resolved.profile.name} linked Google & joined NoorFlow!`,
              actorId: resolved.profile.id,
              actorName: resolved.profile.name,
              target: 'ranks',
              createdAt: ts,
            }).catch(() => {});
          }
        })();
      }
      return {
        restored: resolved.restored,
        mergedFromGuest: resolved.mergedFromGuest,
        name: resolved.profile.name,
      };
    } finally {
      signInTransitionRef.current = false;
    }
  };

  const completeOnboarding = async (input: {
    name: string;
    age: number;
    emblemId: string;
    masjidId: string;
  }) => {
    const isGuestSession = Boolean(
      !googleUserRef.current && (isGuestRef.current || profileRef.current.isGuest)
    );
    const resolvedUid = isGuestSession
      ? profileRef.current.id.startsWith('guest-')
        ? profileRef.current.id
        : `guest-${Date.now()}`
      : firebaseUidRef.current ||
        googleUserRef.current?.uid ||
        (await ensureFirebaseUid()) ||
        profileRef.current.id;
    const ts = Date.now();
    lastLocalMutationAtRef.current = ts;
    const nextProfile: UserProfile = {
      ...profileRef.current,
      id: resolvedUid,
      name: input.name,
      email: isGuestSession ? undefined : googleUserRef.current?.email || profileRef.current.email,
      isGuest: isGuestSession,
      age: input.age,
      emblemId: input.emblemId,
      masjidId: input.masjidId,
      createdAt: profileRef.current.createdAt || ts,
      lastActiveAt: ts,
      avatarTrialStartedAt: profileRef.current.avatarTrialStartedAt || ts,
      online: true,
    };
    profileRef.current = nextProfile;
    profileIdRef.current = nextProfile.id;
    isGuestRef.current = isGuestSession;
    setIsGuest(isGuestSession);
    setProfile(nextProfile);
    setHasOnboarded(true);
    hasOnboardedRef.current = true;
    pledgePersistedRef.current = true;
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(
        buildCorePayload({
          pledgeAccepted: true,
          isGuest: isGuestSession,
          hasOnboarded: true,
          profile: nextProfile,
        })
      )
    ).catch(() => {});
    if (!isGuestSession && firebaseUidRef.current) {
      await upsertNfUser(nextProfile).catch(() => {});
      await broadcastCommunityNotification({
        id: `notif-member-${nextProfile.id}-${ts}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'member',
        title: `New Member Joined: ${nextProfile.name}`,
        detail: `${nextProfile.name} joined NoorFlow · Welcome to the community!`,
        actorId: nextProfile.id,
        actorName: nextProfile.name,
        target: 'ranks',
        createdAt: ts,
      });
    }
  };

  const clearLocalSessionState = async (keepPledgeAccepted: boolean) => {
    clearPendingTasbihTimer();
    tasbihDirtyRef.current = false;
    pledgePersistedRef.current = keepPledgeAccepted;
    await Promise.all([
      clearNativeGoogleSignIn(),
      signOutFirebase().catch(() => {}),
      keepPledgeAccepted
        ? Promise.all([
            AsyncStorage.removeItem(CHAT_CACHE_KEY).catch(() => {}),
            AsyncStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({
                pledgeAccepted: true,
                isDark,
                isGuest: false,
                hasOnboarded: false,
              })
            ).catch(() => {}),
          ])
        : AsyncStorage.multiRemove([STORAGE_KEY, CHAT_CACHE_KEY]).catch(() => {}),
    ]);
    const fresh = createStarterProfile('znshami');
    fresh.name = '';
    firebaseUidRef.current = null;
    googleUserRef.current = null;
    profileRef.current = fresh;
    profileIdRef.current = 'znshami';
    isGuestRef.current = false;
    hasOnboardedRef.current = false;
    lastLocalMutationAtRef.current = 0;
    knownChatIdsRef.current = null;
    knownNotifIdsRef.current = null;
    notifiedChatIdsRef.current.clear();
    notifiedAlertIdsRef.current.clear();
    pendingLocalMasjidsRef.current.clear();
    deletedMasjidIdsRef.current.clear();
    setMasjids(STARTER_MASJIDS);
    setAlerts(INITIAL_ALERTS);
    setCommunity([]);
    setChats([]);
    setGoogleUser(null);
    setIsGuest(false);
    setProfile(fresh);
    setHasOnboarded(false);
    setPledgeAccepted(keepPledgeAccepted);
    setReadAlertIds({});
    setMyBanRecord(null);
    setBanRecords([]);
    setReports([]);
    setLocalFilterWarning(null);

    setChatModalOpen(false);
    setActiveTab('prayers');
  };

  const logoutAccount = async () => {
    clearPendingTasbihTimer();
    const currentUid = firebaseUidRef.current || googleUserRef.current?.uid || profileRef.current.id;
    const isBannedOrDeleted =
      myBanRecordRef.current?.status === 'banned' ||
      profileRef.current?.moderation?.status === 'banned';
    if (
      !isBannedOrDeleted &&
      currentUid &&
      currentUid !== 'znshami' &&
      !currentUid.startsWith('guest-')
    ) {
      const currentProfile = profileRef.current;
      const cleanEmail = (
        googleUserRef.current?.email ||
        currentProfile.email ||
        ''
      )
        .trim()
        .toLowerCase();
      if (hasOnboardedRef.current && currentProfile.name?.trim()) {
        // Persist complete profile before signing out so re-login always finds full account data
        await upsertNfUser({
          ...currentProfile,
          id: currentUid,
          ...(cleanEmail ? { email: cleanEmail } : {}),
          isGuest: false,
          online: false,
          lastActiveAt: Date.now(),
        }).catch(() => {});
      } else {
        await patchNfUserFields(currentUid, { online: false, lastActiveAt: Date.now() }).catch(() => {});
      }
    }
    await clearLocalSessionState(true);
  };

  const resetAccount = async () => {
    // Freeze background heartbeats, pending Tasbih flushes, and snapshot overwrites before wiping Firestore
    clearPendingTasbihTimer();
    tasbihDirtyRef.current = false;
    hasOnboardedRef.current = false;
    signInTransitionRef.current = true;
    try {
      const currentUid = profileRef.current.id;
      const deviceUid = firebaseUidRef.current || googleUserRef.current?.uid || currentUid;
      const accountEmail = googleUserRef.current?.email || profileRef.current.email;
      const uidsToWipe = Array.from(new Set([currentUid, deviceUid].filter(Boolean)));
      const wasGuestAccount =
        isGuestRef.current ||
        (!firebaseUidRef.current && currentUid.startsWith('guest-'));

      if (!wasGuestAccount && (uidsToWipe.length > 0 || accountEmail)) {
        await deleteNfUser(uidsToWipe, accountEmail).catch(() => {});
      }
      await clearLocalSessionState(false);
    } finally {
      signInTransitionRef.current = false;
    }
  };

  const acceptPledge = useCallback(() => setPledgeAccepted(true), []);

  const dismissMyWarning = useCallback(async () => {
    setLocalFilterWarning(null);
    if (isAdminRef.current && profileRef.current?.id) {
      const mod = profileRef.current.moderation;
      if (mod?.lastWarning) {
        await patchNfUserFields(profileRef.current.id, {
          moderation: { ...mod, lastWarning: undefined },
        }).catch(() => {});
      }
    }
  }, []);

  const checkForAppUpdate = useCallback(async () => {
    const policy = await fetchNfAppReleasePolicyOnce();
    if (policy) {
      appReleasePolicyRef.current = policy;
      setAppReleasePolicy(policy);
    }
    const activePolicy = policy ?? appReleasePolicyRef.current;
    return {
      policy: activePolicy,
      updateRequired: isAppUpdateRequired(APP_VERSION_CODE, activePolicy),
      updateAvailable: isNewerAppUpdateAvailable(APP_VERSION_CODE, APP_VERSION_NAME, activePolicy),
    };
  }, []);

  // Memoize context slices separately so toggling modals/alerts/tabs never re-renders heavy screens
  const dataContextValue = useMemo<NoorFlowContextValue>(
    () => ({
      pledgeAccepted,
      acceptPledge,
      authChecked,
      googleUser,
      isGuest,
      continueAsGuest,
      exitGuestMode,
      signInWithGoogleAccount,
      hasOnboarded,
      isHydrated,
      completeOnboarding,
      theme,
      isDark,
      toggleTheme,
      setActiveTab,
      now,
      storageMode,
      profile,
      community: mergedCommunity,
      stats,
      userRank,
      selectedDateKey,
      setSelectedDateKey,
      updateProfile,
      updatePrayerStatus,
      setFridaySurahStatus,
      uploadMasjidProofPhoto,
      deleteMasjidProofPhoto,
      toggleDailyChallenge,
      markAllPendingToday,
      todayPendingCount,
      masjids,
      activeMasjid,
      setSelectedMasjidId,
      addMasjid,
      updateMasjid,
      removeMasjid,
      leaderboard,
      incrementTasbih,
      flushTasbihUpdates,
      completeTasbihRound,
      resetTasbihCounts,
      togglePlannerItem,
      addReflection,
      logoutAccount,
      resetAccount,
      openCheckIn,
      closeCheckIn,
      openTasbihPrompt,
      closeTasbihPrompt,
      setTasbihModalOpen,
      setChallengesModalOpen,
      setRankingModalOpen,
      setChatModalOpen,
      openModalWithGenie,
      openTimingsWithGenie,
      setCommunityChatVisible,
      setAlertsOpen: handleSetAlertsOpen,
      toggleAlerts,
      isAdmin,
      myModeration,
      appReleasePolicy,
      isUpdateRequired,
      isUpdateAvailable,
      checkForAppUpdate,

      dismissMyWarning,
    }),
    // Only domain data & stable setter deps — never depend on chats, alerts, overlay booleans or activeTab!
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      pledgeAccepted,
      authChecked,
      googleUser,
      isGuest,
      hasOnboarded,
      isHydrated,
      theme,
      isDark,
      now,
      storageMode,
      profile,
      mergedCommunity,
      stats,
      userRank,
      selectedDateKey,
      todayPendingCount,
      masjids,
      activeMasjid,
      leaderboard,
      isAdmin,
      myModeration,
      appReleasePolicy,
      isUpdateRequired,
      isUpdateAvailable,
    ]
  );

  const chatContextValue = useMemo<NoorFlowChatContextValue>(
    () => ({
      chats: activeChats,
      moderationConfig,
      validateChatText,
      sendChatMessage,
      retryChatMessage,
      editChatMessage,

      submitChatReport,
      markChatsSeen,
      clearChatForMe,
      setTypingStatus,
      setCommunityChatVisible,
    }),
    [
      activeChats,
      moderationConfig,
      validateChatText,
      sendChatMessage,
      retryChatMessage,
      editChatMessage,

      submitChatReport,
      markChatsSeen,
      clearChatForMe,
      setTypingStatus,
      setCommunityChatVisible,
    ]
  );

  const alertsContextValue = useMemo<NoorFlowAlertsContextValue>(
    () => ({
      alerts: alertsWithRead,
      unreadAlertCount,
      activeBroadcast,
      dismissBroadcast,
      markAllAlertsRead,
    }),
    [alertsWithRead, unreadAlertCount, activeBroadcast, dismissBroadcast, markAllAlertsRead]
  );

  const tabContextValue = useMemo<NoorFlowTabContextValue>(
    () => ({ activeTab }),
    [activeTab]
  );

  const overlayContextValue = useMemo<NoorFlowOverlayContextValue>(
    () => ({
      checkInTarget,
      tasbihPrompt,
      tasbihModalOpen,
      tasbihGenieOrigin,
      tasbihGenieKey,
      challengesModalOpen,
      challengesGenieOrigin,
      challengesGenieKey,
      rankingModalOpen,
      rankingGenieOrigin,
      rankingGenieKey,
      chatModalOpen,
      chatGenieOrigin,
      chatGenieKey,
      timingsGenieOrigin,
      timingsGenieKey,
      alertsOpen,

    }),
    [
      checkInTarget,
      tasbihPrompt,
      tasbihModalOpen,
      tasbihGenieOrigin,
      tasbihGenieKey,
      challengesModalOpen,
      challengesGenieOrigin,
      challengesGenieKey,
      rankingModalOpen,
      rankingGenieOrigin,
      rankingGenieKey,
      chatModalOpen,
      chatGenieOrigin,
      chatGenieKey,
      timingsGenieOrigin,
      timingsGenieKey,
      alertsOpen,

    ]
  );

  return (
    <NoorFlowContext.Provider value={dataContextValue}>
      <NoorFlowChatContext.Provider value={chatContextValue}>
        <NoorFlowAlertsContext.Provider value={alertsContextValue}>
          <NoorFlowTabContext.Provider value={tabContextValue}>
            <NoorFlowOverlayContext.Provider value={overlayContextValue}>
              {children}
            </NoorFlowOverlayContext.Provider>
          </NoorFlowTabContext.Provider>
        </NoorFlowAlertsContext.Provider>
      </NoorFlowChatContext.Provider>
    </NoorFlowContext.Provider>
  );
};

export function useNoorFlow() {
  const ctx = useContext(NoorFlowContext);
  if (!ctx) throw new Error('useNoorFlow must be used within NoorFlowProvider');
  return ctx;
}

export function useNoorFlowChat() {
  const ctx = useContext(NoorFlowChatContext);
  if (!ctx) throw new Error('useNoorFlowChat must be used within NoorFlowProvider');
  return ctx;
}

export function useNoorFlowAlerts() {
  const ctx = useContext(NoorFlowAlertsContext);
  if (!ctx) throw new Error('useNoorFlowAlerts must be used within NoorFlowProvider');
  return ctx;
}

export function useNoorFlowTab() {
  const ctx = useContext(NoorFlowTabContext);
  if (!ctx) throw new Error('useNoorFlowTab must be used within NoorFlowProvider');
  return ctx;
}

export function useNoorFlowOverlays() {
  const ctx = useContext(NoorFlowOverlayContext);
  if (!ctx) throw new Error('useNoorFlowOverlays must be used within NoorFlowProvider');
  return ctx;
}

