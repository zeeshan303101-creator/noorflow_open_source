import { ImageSourcePropType } from 'react-native';
import { AppNotification, Masjid, UserProfile } from '../types/noorflow';

export interface IslamicAvatarDef {
  id: string;
  name: string;
  image: ImageSourcePropType;
  bg: string;
  isSeasonalFlame?: boolean;
  requiredTierIndex?: number;
  requiredRankName?: string;
  flameLevel?: 1 | 2 | 3 | 4;
}

export const ISLAMIC_AVATARS: IslamicAvatarDef[] = [
  {
    id: 'hilal_star',
    name: 'Hilal & Star',
    image: require('../../assets/avatars/hilal_star.png'),
    bg: '#162742',
  },
  {
    id: 'grand_mosque',
    name: 'Grand Mosque',
    image: require('../../assets/avatars/grand_mosque.png'),
    bg: '#334155',
  },
  {
    id: 'al_kaaba',
    name: 'Al-Kaaba',
    image: require('../../assets/avatars/al_kaaba.png'),
    bg: '#1F2937',
  },
  {
    id: 'qubbah',
    name: 'Qubbah',
    image: require('../../assets/avatars/qubbah.png'),
    bg: '#475569',
  },
  {
    id: 'fanous',
    name: 'Fanous',
    image: require('../../assets/avatars/fanous.png'),
    bg: '#78350F',
  },
  {
    id: 'islamic_archway',
    name: 'Islamic Archway',
    image: require('../../assets/avatars/islamic_archway.png'),
    bg: '#92400E',
  },
  {
    id: 'dallah_coffee',
    name: 'Dallah & Coffee',
    image: require('../../assets/avatars/dallah_coffee.png'),
    bg: '#B45309',
  },
  {
    id: 'holy_quran',
    name: 'Holy Quran',
    image: require('../../assets/avatars/holy_quran.png'),
    bg: '#1E3A8A',
  },
  {
    id: 'arabesque',
    name: 'Arabesque',
    image: require('../../assets/avatars/arabesque.png'),
    bg: '#334155',
  },
  {
    id: 'desert_caravan',
    name: 'Desert Caravan',
    image: require('../../assets/avatars/desert_caravan.png'),
    bg: '#C2410C',
  },
  {
    id: 'mabkhara',
    name: 'Mabkhara',
    image: require('../../assets/avatars/mabkhara.png'),
    bg: '#4338CA',
  },
  {
    id: 'dates_tea',
    name: 'Dates & Tea',
    image: require('../../assets/avatars/dates_tea.png'),
    bg: '#1E293B',
  },
  {
    id: 'pomegranate',
    name: 'Pomegranate',
    image: require('../../assets/avatars/pomegranate.png'),
    bg: '#0F172A',
  },
  {
    id: 'prayer_rug',
    name: 'Prayer Rug',
    image: require('../../assets/avatars/prayer_rug.png'),
    bg: '#6D28D9',
  },
  {
    id: 'desert_fortress',
    name: 'Desert Fortress',
    image: require('../../assets/avatars/desert_fortress.png'),
    bg: '#854D0E',
  },
];

export const SEASONAL_FLAME_AVATARS: IslamicAvatarDef[] = [
  // Grandmaster I..III & above (tierIndex >= 16) — First 3 unlocked
  {
    id: 'season_prayer_beads',
    name: 'Prayer Beads',
    image: require('../../assets/avatars/season/prayer_beads.png'),
    bg: '#432818',
    isSeasonalFlame: true,
    requiredTierIndex: 16,
    requiredRankName: 'Grandmaster',
    flameLevel: 1,
  },
  {
    id: 'season_prophets_mosque',
    name: "Prophet's Mosque",
    image: require('../../assets/avatars/season/prophets_mosque.png'),
    bg: '#1E293B',
    isSeasonalFlame: true,
    requiredTierIndex: 16,
    requiredRankName: 'Grandmaster',
    flameLevel: 1,
  },
  {
    id: 'season_moroccan_tea',
    name: 'Moroccan Tea',
    image: require('../../assets/avatars/season/moroccan_tea.png'),
    bg: '#78350F',
    isSeasonalFlame: true,
    requiredTierIndex: 16,
    requiredRankName: 'Grandmaster',
    flameLevel: 1,
  },
  // Conqueror (tierIndex >= 21) — +3 unlocked (Total 6)
  {
    id: 'season_minaret',
    name: 'Minaret',
    image: require('../../assets/avatars/season/minaret.png'),
    bg: '#312E81',
    isSeasonalFlame: true,
    requiredTierIndex: 21,
    requiredRankName: 'Conqueror',
    flameLevel: 2,
  },
  {
    id: 'season_al_oud',
    name: 'Al-Oud',
    image: require('../../assets/avatars/season/al_oud.png'),
    bg: '#7C2D12',
    isSeasonalFlame: true,
    requiredTierIndex: 21,
    requiredRankName: 'Conqueror',
    flameLevel: 2,
  },
  {
    id: 'season_islamic_calligraphy',
    name: 'Calligraphy',
    image: require('../../assets/avatars/season/islamic_calligraphy.png'),
    bg: '#713F12',
    isSeasonalFlame: true,
    requiredTierIndex: 21,
    requiredRankName: 'Conqueror',
    flameLevel: 2,
  },
  // Ultra Conqueror (tierIndex >= 22) — +3 unlocked (Total 9)
  {
    id: 'season_arabic_sweets',
    name: 'Arabic Sweets',
    image: require('../../assets/avatars/season/arabic_sweets.png'),
    bg: '#854D0E',
    isSeasonalFlame: true,
    requiredTierIndex: 22,
    requiredRankName: 'Ultra Conqueror',
    flameLevel: 3,
  },
  {
    id: 'season_wudu_fountain',
    name: 'Wudu Fountain',
    image: require('../../assets/avatars/season/wudu_fountain.png'),
    bg: '#0F766E',
    isSeasonalFlame: true,
    requiredTierIndex: 22,
    requiredRankName: 'Ultra Conqueror',
    flameLevel: 3,
  },
  {
    id: 'season_olive_branch',
    name: 'Olive Branch',
    image: require('../../assets/avatars/season/olive_branch.png'),
    bg: '#3F6212',
    isSeasonalFlame: true,
    requiredTierIndex: 22,
    requiredRankName: 'Ultra Conqueror',
    flameLevel: 3,
  },
  // Unbelievable (tierIndex >= 23) — Remaining 6 unlocked (All 15)
  {
    id: 'season_khanjar',
    name: 'Khanjar',
    image: require('../../assets/avatars/season/khanjar.png'),
    bg: '#581C87',
    isSeasonalFlame: true,
    requiredTierIndex: 23,
    requiredRankName: 'Unbelievable',
    flameLevel: 4,
  },
  {
    id: 'season_alhambra_court',
    name: 'Alhambra Court',
    image: require('../../assets/avatars/season/alhambra_court.png'),
    bg: '#134E4A',
    isSeasonalFlame: true,
    requiredTierIndex: 23,
    requiredRankName: 'Unbelievable',
    flameLevel: 4,
  },
  {
    id: 'season_astrolabe',
    name: 'Astrolabe',
    image: require('../../assets/avatars/season/astrolabe.png'),
    bg: '#422006',
    isSeasonalFlame: true,
    requiredTierIndex: 23,
    requiredRankName: 'Unbelievable',
    flameLevel: 4,
  },
  {
    id: 'season_ramadan_drum',
    name: 'Ramadan Drum',
    image: require('../../assets/avatars/season/ramadan_drum.png'),
    bg: '#1E1B4B',
    isSeasonalFlame: true,
    requiredTierIndex: 23,
    requiredRankName: 'Unbelievable',
    flameLevel: 4,
  },
  {
    id: 'season_figs_fruits',
    name: 'Figs & Fruits',
    image: require('../../assets/avatars/season/figs_fruits.png'),
    bg: '#701A75',
    isSeasonalFlame: true,
    requiredTierIndex: 23,
    requiredRankName: 'Unbelievable',
    flameLevel: 4,
  },
  {
    id: 'season_souk_bazaar',
    name: 'Souk Bazaar',
    image: require('../../assets/avatars/season/souk_bazaar.png'),
    bg: '#9A3412',
    isSeasonalFlame: true,
    requiredTierIndex: 23,
    requiredRankName: 'Unbelievable',
    flameLevel: 4,
  },
];

export const ALL_AVATARS: IslamicAvatarDef[] = [...ISLAMIC_AVATARS, ...SEASONAL_FLAME_AVATARS];

export const AVATAR_TRIAL_DAYS = 15;
export const AVATAR_TRIAL_MS = AVATAR_TRIAL_DAYS * 86400000;

export function getAvatarTrialStatus(
  _trialStartedAt?: number,
  _nowMs: number = Date.now()
): { active: boolean; daysLeft: number; msLeft: number } {
  // 15-day avatar trial disabled; seasonal avatars unlock strictly at Grandmaster+ (or Admin full access).
  return { active: false, daysLeft: 0, msLeft: 0 };
}

export function isSeasonalAvatarUnlocked(
  emblemId?: string,
  currentSeasonTierIndex: number = 0,
  _trialStartedAt?: number,
  _nowMs: number = Date.now(),
  allowAdminUnlock: boolean = false
): boolean {
  if (!emblemId) return true;
  if (allowAdminUnlock) return true;
  const seasonal = SEASONAL_FLAME_AVATARS.find((a) => a.id === emblemId);
  if (!seasonal) return true;
  return currentSeasonTierIndex >= (seasonal.requiredTierIndex ?? 16);
}

export function getTierFlameIntensity(tierIndex: number): 0 | 1 | 2 | 3 | 4 {
  if (tierIndex >= 23) return 4; // Unbelievable
  if (tierIndex >= 22) return 3; // Ultra Conqueror
  if (tierIndex >= 21) return 2; // Conqueror
  if (tierIndex >= 16) return 1; // Grandmaster I-III / Ace
  return 0;
}

const LEGACY_AVATAR_MAP: Record<string, string> = {
  olive: 'hilal_star',
  hilal: 'hilal_star',
  grand: 'grand_mosque',
  fanoos: 'fanous',
  mihrab: 'islamic_archway',
  tasbih: 'mabkhara',
  rub: 'desert_caravan',
  geometric: 'arabesque',
  open: 'holy_quran',
  minaret: 'desert_fortress',
  qibla: 'prayer_rug',
};

export function resolveAvatar(
  emblemId?: string,
  currentSeasonTierIndex?: number,
  trialStartedAt?: number,
  nowMs: number = Date.now(),
  allowAdminUnlock: boolean = false
): IslamicAvatarDef {
  if (!emblemId) return ISLAMIC_AVATARS[0];
  const direct = ALL_AVATARS.find((a) => a.id === emblemId);
  if (direct) {
    if (
      direct.isSeasonalFlame &&
      !allowAdminUnlock &&
      typeof currentSeasonTierIndex === 'number' &&
      !isSeasonalAvatarUnlocked(direct.id, currentSeasonTierIndex, trialStartedAt, nowMs, allowAdminUnlock)
    ) {
      return ISLAMIC_AVATARS[0];
    }
    return direct;
  }
  const mappedId = LEGACY_AVATAR_MAP[emblemId];
  if (mappedId) {
    const mapped = ISLAMIC_AVATARS.find((a) => a.id === mappedId);
    if (mapped) return mapped;
  }
  return ISLAMIC_AVATARS[0];
}

export const STARTER_MASJIDS: Masjid[] = [
  {
    id: 'masjid-chandwarah',
    name: 'Masjid Chandwarah',
    city: 'Muzaffarpur, IN',
    announcement: 'Weekly Tafsir halqa every Thursday after Maghrib.',
    jummahAzaan: '12:10',
    jummahJamaat: '13:10',
    timings: {
      fajr: { azaan: '04:30', jamaat: '04:45' },
      dhuhr: { azaan: '12:45', jamaat: '13:10' },
      asr: { azaan: '15:40', jamaat: '16:00' },
      maghrib: { azaan: '17:40', jamaat: '17:45' },
      isha: { azaan: '19:30', jamaat: '20:00' },
    },
  },
  {
    id: 'jama-madjid-ssc',
    name: 'Jama Madjid SSC',
    city: 'Muzaffarpur, IN',
    announcement: 'Jummah Khutbah starts at 1:07 PM · Please arrive early.',
    jummahAzaan: '12:15',
    jummahJamaat: '13:12',
    timings: {
      fajr: { azaan: '05:15', jamaat: '05:45' },
      dhuhr: { azaan: '13:00', jamaat: '13:30' },
      asr: { azaan: '15:45', jamaat: '16:00' },
      maghrib: { azaan: '16:57', jamaat: '17:00' },
      isha: { azaan: '19:45', jamaat: '20:15' },
    },
  },
];

export function createStarterProfile(uid = 'znshami'): UserProfile {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: uid,
    name: 'znshami',
    age: 16,
    masjidId: 'masjid-chandwarah',
    emblemId: 'hilal_star',
    createdAt: now,
    lastActiveAt: now,
    avatarTrialStartedAt: now,
    online: true,
    jamaatRemindersEnabled: true,
    autoSilentDuringPrayer: false,
    chatSoundEnabled: true,
    chatHapticsEnabled: true,
    theme: 'light',
    language: 'default',
    cityName: 'Muzaffarpur, IN',
    lat: 26.1209,
    lng: 85.3647,
    logs: {},
    tasbih: {
      activePhrase: 'subhanallah',
      counts: {
        subhanallah: 0,
        alhamdulillah: 0,
        allahuakbar: 0,
        astaghfirullah: 0,
      },
      targetCount: 33,
      soundEnabled: true,
      todayDhikr: 0,
      todayTasbihFull: 0,
      allTimeDhikr: 0,
      allTimeTasbihFull: 0,
      hapticStrength: 'medium',
      lastActiveDate: today,
    },
    planner: {},
    reflections: {},
  };
}

export const INITIAL_ALERTS: AppNotification[] = [];

export const RAMADAN_PLANNER_ITEMS = [
  { id: 'sunnah-fast', label: 'Sunnah / Ramadan Fast Intention (Suhoor & Niyyah)' },
  { id: 'tahajjud', label: 'Tahajjud / Night Qiyam & Witr Prayer' },
  { id: 'adhkar', label: 'Morning & Evening Adhkar' },
  { id: 'istighfar', label: '100× Istighfar & Durood Shareef' },
  { id: 'sadaqah', label: 'Daily Sadaqah or Helping Family' },
];
