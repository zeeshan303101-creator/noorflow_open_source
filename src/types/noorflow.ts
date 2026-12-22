export type TabKey = 'prayers' | 'timings' | 'ranks' | 'account';

export type AppLanguage = 'default' | 'en' | 'hi' | 'ur' | 'ar';

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type PrayerStatus = 'prayed' | 'qaza' | 'missed' | 'excused' | 'pending';

export type TasbihPhrase =
  | 'subhanallah'
  | 'alhamdulillah'
  | 'allahuakbar'
  | 'astaghfirullah';

export type HapticStrength = 'off' | 'light' | 'medium' | 'strong';

export interface PrayerScheduleSlot {
  azaan: string; // 24h HH:mm
  jamaat: string; // 24h HH:mm
}

export interface Masjid {
  id: string;
  name: string;
  area?: string;
  streetMark?: string;
  city?: string;
  state?: string;
  country?: string;
  scheduleDate?: string;
  deleted?: boolean;
  announcement: string;
  timings: Record<PrayerName, PrayerScheduleSlot>;
  jummahAzaan: string;
  jummahJamaat: string;
}

export interface DailyPrayerLog {
  date: string; // YYYY-MM-DD
  prayers: Partial<Record<PrayerName, PrayerStatus>>;
  tasbihFullToday?: number;
  dhikrToday?: number;
  fridaySurahCompleted?: boolean;
  fridaySurahName?: string;
  completedChallenges?: string[];
}

export interface TasbihState {
  activePhrase: TasbihPhrase;
  counts: Record<TasbihPhrase, number>;
  targetCount?: number;
  soundEnabled?: boolean;
  todayDhikr: number;
  todayTasbihFull: number;
  allTimeDhikr: number;
  allTimeTasbihFull: number;
  hapticStrength: HapticStrength;
  lastActiveDate: string;
}

export interface MasjidProofPhoto {
  id: string;
  dateKey: string; // YYYY-MM-DD
  masjidId: string;
  masjidName: string;
  imageDataUrl: string;
  createdAt: number;
}

export type ModerationStatus = 'active' | 'muted' | 'suspended' | 'banned';

export interface UserModerationState {
  status: ModerationStatus;
  reason?: string;
  until?: number | null;
  warningCount?: number;
  lastWarning?: string;
  lastWarningAt?: number;
  updatedAt: number;
  updatedBy?: string;
}

export interface ChatReport {
  id: string;
  messageId: string;
  messageText: string;
  hasMedia?: boolean;
  senderId: string;
  senderName: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: number;
  resolvedAt?: number;
  resolvedBy?: string;
  resolutionNote?: string;
}

export interface BanRecord {
  id: string;
  uid: string;
  email?: string;
  name?: string;
  status: 'suspended' | 'banned';
  reason: string;
  until?: number | null;
  updatedAt: number;
  updatedBy: string;
}

export interface ModerationConfig {
  customBlockedWords: string[];
  autoFilterEnabled: boolean;
  autoWarnOnFilter: boolean;
  updatedAt: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  isGuest?: boolean;
  age: number;
  masjidId: string;
  emblemId: string;
  adminRankOverrideTierIndex?: number | null;
  createdAt: number;
  lastActiveAt: number;
  avatarTrialStartedAt?: number;
  online: boolean;
  jamaatRemindersEnabled: boolean;
  autoSilentDuringPrayer?: boolean;
  chatSoundEnabled?: boolean;
  chatHapticsEnabled?: boolean;
  chatClearedAt?: number;
  typingTo?: string | null;
  typingAt?: number;
  theme?: 'light' | 'dark';
  language?: AppLanguage;
  cityName: string;
  lat: number;
  lng: number;
  logs: Record<string, DailyPrayerLog>;
  tasbih: TasbihState;
  planner?: Record<string, string[]>;
  reflections?: Record<
    string,
    { mood: string; gratitude: string; intention: string; updatedAt: number }
  >;
  masjidProofs?: MasjidProofPhoto[];
  moderation?: UserModerationState;
}

export interface ComputedUserStats {
  todayPoints: number;
  todayPrayersDone: number;
  weeklyPoints: number;
  prevWeeklyPoints: number;
  monthlyPoints: number;
  prevMonthlyPoints: number;
  allTimePoints: number;
  totalPrayersLogged: number;
  currentStreak: number;
  bestStreak: number;
  istiqamahProgress: number;
  goldCrescentUnlocked: boolean;
  tasbihPoints: number;
  allTimeTasbihFull: number;
  allTimeDhikr: number;
}

export interface SeasonalRankInfo {
  seasonLabel: string;
  seasonNumber: number;
  daysRemaining: number;
  totalStars: number;
  tierIndex: number;
  tierName: string;
  tierGroup: string;
  starsInTier: number;
  starsPerTier: number;
  nextTierName: string | null;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  age: number;
  emblemId: string;
  avatarTrialStartedAt?: number;
  weeklyPoints: number;
  prevWeeklyPoints: number;
  monthlyPoints: number;
  prevMonthlyPoints: number;
  allTimePoints: number;
  tasbihFullCount: number;
  dhikrCount: number;
  streak: number;
  goldCrescentUnlocked: boolean;
  isAdmin?: boolean;
  online: boolean;
  isCurrentUser?: boolean;
  seasonalRank: SeasonalRankInfo;
  masjidProofs?: MasjidProofPhoto[];
  moderation?: UserModerationState;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  recipientId: string;
  text: string;
  imageDataUrl?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  replyTo?: {
    id: string;
    senderId?: string;
    senderName: string;
    text: string;
    hasImage?: boolean;
    hasAudio?: boolean;
  };
  editedAt?: number;
  seenBy?: Record<string, number>;
  createdAt: number;
  serverCreatedAt?: number;
  expiresAt: number;
  deliveryStatus?: 'sending' | 'failed';
}

export interface AppNotification {
  id: string;
  type: 'masjid' | 'chat' | 'proof' | 'member' | 'moderation';
  masjidAction?: 'added' | 'updated' | 'removed';
  title: string;
  detail: string;
  actorId: string;
  actorName: string;
  target: TabKey | 'community';
  createdAt: number;
  read?: boolean;
}
