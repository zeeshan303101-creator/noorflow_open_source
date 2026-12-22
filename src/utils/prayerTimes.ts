import type {
  ComputedUserStats,
  DailyPrayerLog,
  Masjid,
  PrayerName,
  SeasonalRankInfo,
  UserProfile,
} from '../types/noorflow';
import { isAdminUser } from './moderation';

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

export const PRAYER_ORDER: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const PRAYER_META: Record<
  PrayerName,
  { label: string; arabic: string; fridayLabel?: string; fridayArabic?: string }
> = {
  fajr: { label: 'Fajr', arabic: 'الفجر' },
  dhuhr: {
    label: 'Dhuhr (Zohar)',
    arabic: 'الظهر',
    fridayLabel: 'Jummah',
    fridayArabic: 'الجمعة',
  },
  asr: { label: 'Asr', arabic: 'العصر' },
  maghrib: { label: 'Maghrib', arabic: 'المغرب' },
  isha: { label: 'Isha', arabic: 'العشاء' },
};

export interface CityPreset {
  name: string;
  lat: number;
  lng: number;
}

export const CITIES: CityPreset[] = [
  // India & South Asia
  { name: 'Muzaffarpur, IN', lat: 26.1209, lng: 85.3647 },
  { name: 'Patna, IN', lat: 25.5941, lng: 85.1376 },
  { name: 'New Delhi, IN', lat: 28.6139, lng: 77.209 },
  { name: 'Mumbai, IN', lat: 19.076, lng: 72.8777 },
  { name: 'Hyderabad, IN', lat: 17.385, lng: 78.4867 },
  { name: 'Lucknow, IN', lat: 26.8467, lng: 80.9462 },
  { name: 'Bengaluru, IN', lat: 12.9716, lng: 77.5946 },
  { name: 'Kolkata, IN', lat: 22.5726, lng: 88.3639 },
  { name: 'Chennai, IN', lat: 13.0827, lng: 80.2707 },
  { name: 'Ahmedabad, IN', lat: 23.0225, lng: 72.5714 },
  { name: 'Pune, IN', lat: 18.5204, lng: 73.8567 },
  { name: 'Jaipur, IN', lat: 26.9124, lng: 75.7873 },
  { name: 'Srinagar, IN', lat: 34.0837, lng: 74.7973 },
  { name: 'Darbhanga, IN', lat: 26.1542, lng: 85.8918 },
  { name: 'Aligarh, IN', lat: 27.8974, lng: 78.088 },
  { name: 'Karachi, PK', lat: 24.8607, lng: 67.0011 },
  { name: 'Lahore, PK', lat: 31.5204, lng: 74.3587 },
  { name: 'Islamabad, PK', lat: 33.6844, lng: 73.0479 },
  { name: 'Dhaka, BD', lat: 23.8103, lng: 90.4125 },
  { name: 'Chattogram, BD', lat: 22.3569, lng: 91.7832 },
  { name: 'Kathmandu, NP', lat: 27.7172, lng: 85.324 },
  { name: 'Colombo, LK', lat: 6.9271, lng: 79.8612 },

  // Middle East & Holy Cities
  { name: 'Makkah, SA', lat: 21.4225, lng: 39.8262 },
  { name: 'Madinah, SA', lat: 24.4672, lng: 39.6112 },
  { name: 'Riyadh, SA', lat: 24.7136, lng: 46.6753 },
  { name: 'Jeddah, SA', lat: 21.4858, lng: 39.1925 },
  { name: 'Dammam, SA', lat: 26.4207, lng: 50.0888 },
  { name: 'Dubai, AE', lat: 25.2048, lng: 55.2708 },
  { name: 'Abu Dhabi, AE', lat: 24.4539, lng: 54.3773 },
  { name: 'Sharjah, AE', lat: 25.3463, lng: 55.4209 },
  { name: 'Doha, QA', lat: 25.2854, lng: 51.531 },
  { name: 'Kuwait City, KW', lat: 29.3759, lng: 47.9774 },
  { name: 'Manama, BH', lat: 26.2285, lng: 50.586 },
  { name: 'Muscat, OM', lat: 23.588, lng: 58.3829 },
  { name: 'Amman, JO', lat: 31.9454, lng: 35.9284 },
  { name: 'Jerusalem, PS', lat: 31.7683, lng: 35.2137 },
  { name: 'Beirut, LB', lat: 33.8938, lng: 35.5018 },
  { name: 'Baghdad, IQ', lat: 33.3152, lng: 44.3661 },
  { name: 'Istanbul, TR', lat: 41.0082, lng: 28.9784 },
  { name: 'Ankara, TR', lat: 39.9334, lng: 32.8597 },
  { name: 'Tehran, IR', lat: 35.6892, lng: 51.389 },

  // Southeast & East Asia
  { name: 'Jakarta, ID', lat: -6.2088, lng: 106.8456 },
  { name: 'Surabaya, ID', lat: -7.2575, lng: 112.7521 },
  { name: 'Bandung, ID', lat: -6.9175, lng: 107.6191 },
  { name: 'Kuala Lumpur, MY', lat: 3.139, lng: 101.6869 },
  { name: 'Penang, MY', lat: 5.4141, lng: 100.3288 },
  { name: 'Singapore, SG', lat: 1.3521, lng: 103.8198 },
  { name: 'Bandar Seri Begawan, BN', lat: 4.9031, lng: 114.9398 },
  { name: 'Bangkok, TH', lat: 13.7563, lng: 100.5018 },
  { name: 'Manila, PH', lat: 14.5995, lng: 120.9842 },
  { name: 'Tokyo, JP', lat: 35.6762, lng: 139.6503 },
  { name: 'Osaka, JP', lat: 34.6937, lng: 135.5023 },
  { name: 'Seoul, KR', lat: 37.5665, lng: 126.978 },
  { name: 'Beijing, CN', lat: 39.9042, lng: 116.4074 },
  { name: 'Shanghai, CN', lat: 31.2304, lng: 121.4737 },
  { name: 'Hong Kong, HK', lat: 22.3193, lng: 114.1694 },

  // Europe
  { name: 'London, UK', lat: 51.5072, lng: -0.1276 },
  { name: 'Birmingham, UK', lat: 52.4862, lng: -1.8904 },
  { name: 'Manchester, UK', lat: 53.4808, lng: -2.2426 },
  { name: 'Bradford, UK', lat: 53.796, lng: -1.7594 },
  { name: 'Paris, FR', lat: 48.8566, lng: 2.3522 },
  { name: 'Marseille, FR', lat: 43.2965, lng: 5.3698 },
  { name: 'Berlin, DE', lat: 52.52, lng: 13.405 },
  { name: 'Frankfurt, DE', lat: 50.1109, lng: 8.6821 },
  { name: 'Munich, DE', lat: 48.1351, lng: 11.582 },
  { name: 'Amsterdam, NL', lat: 52.3676, lng: 4.9041 },
  { name: 'Brussels, BE', lat: 50.8503, lng: 4.3517 },
  { name: 'Madrid, ES', lat: 40.4168, lng: -3.7038 },
  { name: 'Barcelona, ES', lat: 41.3874, lng: 2.1686 },
  { name: 'Rome, IT', lat: 41.9028, lng: 12.4964 },
  { name: 'Milan, IT', lat: 45.4642, lng: 9.19 },
  { name: 'Vienna, AT', lat: 48.2082, lng: 16.3738 },
  { name: 'Zurich, CH', lat: 47.3769, lng: 8.5417 },
  { name: 'Stockholm, SE', lat: 59.3293, lng: 18.0686 },
  { name: 'Oslo, NO', lat: 59.9139, lng: 10.7522 },
  { name: 'Sarajevo, BA', lat: 43.8563, lng: 18.4131 },
  { name: 'Moscow, RU', lat: 55.7558, lng: 37.6173 },

  // North & South America
  { name: 'New York, US', lat: 40.7128, lng: -74.006 },
  { name: 'Los Angeles, US', lat: 34.0522, lng: -118.2437 },
  { name: 'Chicago, US', lat: 41.8781, lng: -87.6298 },
  { name: 'Houston, US', lat: 29.7604, lng: -95.3698 },
  { name: 'Dearborn, US', lat: 42.3223, lng: -83.1763 },
  { name: 'Dallas, US', lat: 32.7767, lng: -96.797 },
  { name: 'Washington DC, US', lat: 38.9072, lng: -77.0369 },
  { name: 'San Francisco, US', lat: 37.7749, lng: -122.4194 },
  { name: 'Toronto, CA', lat: 43.6532, lng: -79.3832 },
  { name: 'Montreal, CA', lat: 45.5017, lng: -73.5673 },
  { name: 'Vancouver, CA', lat: 49.2827, lng: -123.1207 },
  { name: 'Ottawa, CA', lat: 45.4215, lng: -75.6972 },
  { name: 'Mexico City, MX', lat: 19.4326, lng: -99.1332 },
  { name: 'Sao Paulo, BR', lat: -23.5505, lng: -46.6333 },
  { name: 'Buenos Aires, AR', lat: -34.6037, lng: -58.3816 },

  // Africa & Oceania
  { name: 'Cairo, EG', lat: 30.0444, lng: 31.2357 },
  { name: 'Alexandria, EG', lat: 31.2001, lng: 29.9187 },
  { name: 'Casablanca, MA', lat: 33.5731, lng: -7.5898 },
  { name: 'Rabat, MA', lat: 34.0209, lng: -6.8416 },
  { name: 'Algiers, DZ', lat: 36.7538, lng: 3.0588 },
  { name: 'Tunis, TN', lat: 36.8065, lng: 10.1815 },
  { name: 'Lagos, NG', lat: 6.5244, lng: 3.3792 },
  { name: 'Abuja, NG', lat: 9.0765, lng: 7.3986 },
  { name: 'Nairobi, KE', lat: -1.2921, lng: 36.8219 },
  { name: 'Addis Ababa, ET', lat: 9.032, lng: 38.7469 },
  { name: 'Khartoum, SD', lat: 15.5007, lng: 32.5599 },
  { name: 'Dakar, SN', lat: 14.7167, lng: -17.4677 },
  { name: 'Johannesburg, ZA', lat: -26.2041, lng: 28.0473 },
  { name: 'Cape Town, ZA', lat: -33.9249, lng: 18.4241 },
  { name: 'Sydney, AU', lat: -33.8688, lng: 151.2093 },
  { name: 'Melbourne, AU', lat: -37.8136, lng: 144.9631 },
  { name: 'Perth, AU', lat: -31.9505, lng: 115.8605 },
  { name: 'Auckland, NZ', lat: -36.8485, lng: 174.7633 },
];

export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, offset: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + offset);
  return copy;
}

export function isFriday(date: Date = new Date()): boolean {
  return date.getDay() === 5;
}

export interface FridaySurahRecommendation {
  number: number;
  englishName: string;
  arabicName: string;
  ayahs: number;
  virtue: string;
}

export const FRIDAY_RECOMMENDED_SURAHS: FridaySurahRecommendation[] = [
  {
    number: 18,
    englishName: 'Surah Al-Kahf',
    arabicName: 'سُورَةُ الْكَهْف',
    ayahs: 110,
    virtue: 'Illuminates your week with light from one Friday to the next',
  },
  {
    number: 62,
    englishName: "Surah Al-Jumu'ah",
    arabicName: 'سُورَةُ الْجُمُعَة',
    ayahs: 11,
    virtue: 'Sunnah Jumu’ah recitation renewing dhikr, unity, and gratitude',
  },
  {
    number: 36,
    englishName: 'Surah Yasin',
    arabicName: 'سُورَةُ يَس',
    ayahs: 83,
    virtue: 'The heart of the Qur’an; brings calm and mercy to your home',
  },
  {
    number: 55,
    englishName: 'Surah Ar-Rahman',
    arabicName: 'سُورَةُ الرَّحْمَٰن',
    ayahs: 78,
    virtue: 'Inspires deep shukr reflecting on countless blessings of Allah',
  },
  {
    number: 67,
    englishName: 'Surah Al-Mulk',
    arabicName: 'سُورَةُ الْمُلْك',
    ayahs: 30,
    virtue: 'A constant companion and intercessor shielding the believer',
  },
  {
    number: 56,
    englishName: "Surah Al-Waqi'ah",
    arabicName: 'سُورَةُ الْوَاقِعَة',
    ayahs: 96,
    virtue: 'Encourages humility, reliance on Allah, and barakah in sustenance',
  },
  {
    number: 32,
    englishName: 'Surah As-Sajdah',
    arabicName: 'سُورَةُ السَّجْدَة',
    ayahs: 30,
    virtue: 'Recited on Friday dawn remembering humility before the Creator',
  },
  {
    number: 44,
    englishName: 'Surah Ad-Dukhan',
    arabicName: 'سُورَةُ الدُّخَان',
    ayahs: 59,
    virtue: 'Seeking forgiveness and mercy on the blessed day of Jumu’ah',
  },
  {
    number: 87,
    englishName: "Surah Al-A'la",
    arabicName: 'سُورَةُ الْأَعْلَى',
    ayahs: 19,
    virtue: 'Sunnah Jumu’ah recitation glorifying the name of your Lord Most High',
  },
  {
    number: 88,
    englishName: 'Surah Al-Ghashiyah',
    arabicName: 'سُورَةُ الْغَاشِيَة',
    ayahs: 26,
    virtue: 'Sunnah second-rak’ah Jumu’ah reflection on accountability and reward',
  },
];

/** Rotates deterministically across weekly Fridays so each Friday recommends a distinct Surah. */
export function getFridayRecommendedSurah(date: Date = new Date()): FridaySurahRecommendation {
  const anchorUtcMs = Date.UTC(2026, 11, 4); // Friday, Dec 4, 2026 -> Surah Al-Kahf first
  const localUtcMs = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const weekIdx = Math.floor((localUtcMs - anchorUtcMs) / (7 * 86400000));
  const len = FRIDAY_RECOMMENDED_SURAHS.length;
  const idx = ((weekIdx % len) + len) % len;
  return FRIDAY_RECOMMENDED_SURAHS[idx];
}

export interface DailyChallengeItem {
  id: string;
  title: string;
  subtitle: string;
  points: number;
  category: string;
  icon: 'azaan' | 'invite' | 'sun' | 'charity' | 'dhikr' | 'parents' | 'masjid' | 'quran' | 'jummah';
}

export const FRIDAY_SPECIAL_CHALLENGES: DailyChallengeItem[] = [
  {
    id: 'jummah-first-row',
    title: 'Pray Jummah in the First Row',
    subtitle: 'Arrive early before the Khutbah begins and stand in the very first row for Jumu’ah Salah.',
    points: 5,
    category: "JUMU'AH SPECIAL",
    icon: 'jummah',
  },
  {
    id: 'jummah-ghusl-early',
    title: 'Jumu’ah Sunnah Ghusl & Early Walk',
    subtitle: 'Perform Friday Ghusl, wear clean attire, apply itr, and walk calmly to the Masjid.',
    points: 5,
    category: "JUMU'AH SUNNAH",
    icon: 'jummah',
  },
];

export const CHALLENGE_POOL: DailyChallengeItem[] = [
  {
    id: 'give-azaan',
    title: 'Give Azaan at Your Masjid or Musalla',
    subtitle: 'Call the Azaan for any Fard prayer (or repeat the Azaan word-by-word with the Muezzin).',
    points: 5,
    category: 'Masjid Spirit',
    icon: 'azaan',
  },
  {
    id: 'invite-prayer',
    title: 'Invite Someone to Namaz',
    subtitle: 'Encourage or walk with a friend, brother, or family member to pray together in Jamaat today.',
    points: 5,
    category: 'Dawah & Brotherhood',
    icon: 'invite',
  },
  {
    id: 'silent-sadaqah',
    title: 'Give Hidden Sadaqah Today',
    subtitle: 'Help someone quietly or place charity in the Masjid box for the sake of Allah alone.',
    points: 5,
    category: 'Compassion',
    icon: 'charity',
  },
  {
    id: 'first-row-takbir',
    title: 'Catch Takbir-e-Ula in the First Row',
    subtitle: 'Reach the Masjid before Iqamah and stand in the front saff for Jamaat.',
    points: 5,
    category: 'Jamaat Excellence',
    icon: 'masjid',
  },
  {
    id: 'fajr-ishraq',
    title: 'Pray Fajr in Jamaat & Ishraq',
    subtitle: 'Stay in dhikr after Fajr until sunrise settles and offer 2 rakaat Ishraq.',
    points: 5,
    category: 'Morning Noor',
    icon: 'sun',
  },
  {
    id: 'parents-dua',
    title: 'Serve & Make Dua for Your Parents',
    subtitle: 'Speak gently, assist your parents or elders, and make heartfelt dua for them after Salah.',
    points: 5,
    category: 'Birr al-Walidayn',
    icon: 'parents',
  },
  {
    id: 'surah-mulk',
    title: 'Recite Surah Al-Mulk Before Sleep',
    subtitle: 'Read or listen attentively to Surah Al-Mulk (Chapter 67) tonight after Isha.',
    points: 5,
    category: 'Quran Sunnah',
    icon: 'quran',
  },
  {
    id: 'evening-adhkar',
    title: 'Complete Morning & Evening Adhkar',
    subtitle: 'Recite Ayat-ul-Kursi after each Fard salah plus 100x Astaghfirullah today.',
    points: 5,
    category: 'Remembrance',
    icon: 'dhikr',
  },
  {
    id: 'durood-sharif',
    title: 'Send 100x Durood Upon the Prophet ﷺ',
    subtitle: 'Recite Salawat consciously throughout the day to bring peace and barakah.',
    points: 5,
    category: 'Sunnah Love',
    icon: 'dhikr',
  },
];

/** Returns 6 rotating daily challenges (+5 pts each); on Fridays injects a rotating Jumu'ah challenge (incl. first row). */
export function getDailyChallenges(date: Date = new Date()): DailyChallengeItem[] {
  const dateKey = toDateKey(date);
  const daySeed = Math.abs(Number(dateKey.replace(/-/g, ''))) % CHALLENGE_POOL.length;
  const rotated = [...CHALLENGE_POOL.slice(daySeed), ...CHALLENGE_POOL.slice(0, daySeed)];

  if (isFriday(date)) {
    const fridayIdx = Math.floor(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / (7 * 86400000)
    );
    const extraFriday =
      Math.abs(fridayIdx) % 2 === 1 ? [FRIDAY_SPECIAL_CHALLENGES[1]] : [];
    return [
      FRIDAY_SPECIAL_CHALLENGES[0],
      ...extraFriday,
      ...rotated.filter((c) => c.id !== 'first-row-takbir'),
    ].slice(0, 6);
  }
  return rotated.slice(0, 6);
}

export function timeToMinutes(hhmm: string): number {
  const trimmed = hhmm.trim();
  const ampm = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const m = parseInt(ampm[2], 10);
    const mer = ampm[3].toUpperCase();
    if (mer === 'PM' && h !== 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return h * 60 + m;
  }
  const [h, m] = trimmed.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatTime12h(hhmm: string): string {
  if (/AM|PM/i.test(hhmm)) return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export function getPrayerDisplayLabel(
  prayer: PrayerName,
  date: Date = new Date()
): { label: string; arabic: string } {
  const meta = PRAYER_META[prayer];
  if (prayer === 'dhuhr' && isFriday(date) && meta.fridayLabel && meta.fridayArabic) {
    return { label: meta.fridayLabel, arabic: meta.fridayArabic };
  }
  return { label: meta.label, arabic: meta.arabic };
}

export function getPrayerSlot(masjid: Masjid, prayer: PrayerName, date: Date = new Date()) {
  if (prayer === 'dhuhr' && isFriday(date)) {
    return { azaan: masjid.jummahAzaan, jamaat: masjid.jummahJamaat };
  }
  return masjid.timings[prayer];
}

export function hasPrayerTimePassed(
  masjid: Masjid,
  prayer: PrayerName,
  now: Date = new Date()
): boolean {
  const slot = getPrayerSlot(masjid, prayer, now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  return currentMinutes >= timeToMinutes(slot.azaan);
}

export function getUpcomingPrayer(
  masjid: Masjid,
  now: Date = new Date()
): {
  prayer: PrayerName;
  label: string;
  azaan: string;
  jamaat: string;
  remainingLabel: string;
} {
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  for (const p of PRAYER_ORDER) {
    const slot = getPrayerSlot(masjid, p, now);
    const jamaatMins = timeToMinutes(slot.jamaat);
    if (jamaatMins > currentMinutes) {
      const diff = jamaatMins - currentMinutes;
      const hrs = Math.floor(diff / 60);
      const mins = diff % 60;
      const remainingLabel = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
      const disp = getPrayerDisplayLabel(p, now);
      return {
        prayer: p,
        label: disp.label.replace(' (Zohar)', ''),
        azaan: slot.azaan,
        jamaat: slot.jamaat,
        remainingLabel,
      };
    }
  }
  const fajrTomorrow = masjid.timings.fajr;
  const diff = 24 * 60 - currentMinutes + timeToMinutes(fajrTomorrow.jamaat);
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  return {
    prayer: 'fajr',
    label: 'Fajr',
    azaan: fajrTomorrow.azaan,
    jamaat: fajrTomorrow.jamaat,
    remainingLabel: `${hrs}h ${mins}m`,
  };
}

export function formatHeaderDateLine(now: Date = new Date()): string {
  const greg = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  let hijri = '';
  try {
    hijri = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
  } catch {
    hijri = 'Islamic Calendar';
  }
  const time = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${greg} · ${hijri} · ${time}`;
}

export function getWeekBounds(now: Date = new Date()) {
  const day = now.getDay();
  const diffToMon = (day + 6) % 7;
  const monday = addDays(now, -diffToMon);
  const sunday = addDays(monday, 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return {
    startKey: toDateKey(monday),
    endKey: toDateKey(sunday),
    label: `${fmt(monday)} – ${fmt(sunday)}`,
  };
}

export function getPreviousWeekBounds(now: Date = new Date()) {
  return getWeekBounds(addDays(now, -7));
}

export function getPreviousMonthPrefix(now: Date = new Date()): string {
  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, '0')}`;
}

export const LEADER_DAILY_QUOTES: string[] = [
  'Stand Firm in Salah. Rise in Every Blessing.',
  'First to the Saff, Steady Through the Storm.',
  'Discipline in Fajr Lights Up the Entire Day.',
  'Quiet Consistency Outshines Passing Bursts.',
  'Guard Your Prayer Times & Allah Guards You.',
  'Every Rak’ah Is a Step Closer to Peace.',
  'Lead by Sincerity. Inspire Through Humility.',
  'Small Daily Worship Is Most Beloved to Allah.',
  'Never Trade Your Akhirah for a Passing Delay.',
  'Strong Faith Is Built One Waqt at a Time.',
  'Your Best Companion Today Is a Timely Sujood.',
  'Honor Every Azaan; Victory Follows Patience.',
  'Keep Your Flame Alive from Fajr to Isha.',
  'True Rank Belongs to Hearts Anchored in Dhikr.',
];

/** Returns a deterministic daily-rotating motivational quote for the Weekly or Monthly #1 leader. */
export function getLeaderDailyQuote(
  now: Date = new Date(),
  period: 'weekly' | 'monthly' = 'weekly'
): string {
  const utcDay = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  const offset = period === 'monthly' ? 5 : 0;
  const len = LEADER_DAILY_QUOTES.length;
  const idx = (((utcDay + offset) % len) + len) % len;
  return LEADER_DAILY_QUOTES[idx];
}

export function scoreDailyLog(log?: DailyPrayerLog): {
  points: number;
  prayerPoints: number;
  challengePoints: number;
  prayersDone: number;
  isFullDay: boolean;
  fridaySurahCompleted: boolean;
} {
  if (!log) {
    return {
      points: 0,
      prayerPoints: 0,
      challengePoints: 0,
      prayersDone: 0,
      isFullDay: false,
      fridaySurahCompleted: false,
    };
  }
  let prayerPoints = 0;
  let prayersDone = 0;
  for (const p of PRAYER_ORDER) {
    const status = log.prayers?.[p];
    if (status === 'prayed') {
      prayerPoints += 10;
      prayersDone += 1;
    } else if (status === 'qaza') {
      prayerPoints += 5;
      prayersDone += 1;
    } else if (status === 'excused') {
      prayersDone += 1;
    }
  }
  const fridaySurahCompleted = Boolean(log.fridaySurahCompleted);
  const challengePoints = (log.completedChallenges?.length ?? 0) * 5;
  const points = prayerPoints + (fridaySurahCompleted ? 10 : 0) + challengePoints;
  const fullFive = PRAYER_ORDER.every(
    (p) => log.prayers?.[p] === 'prayed' || log.prayers?.[p] === 'excused'
  );
  return {
    points,
    prayerPoints,
    challengePoints,
    prayersDone,
    isFullDay: fullFive,
    fridaySurahCompleted,
  };
}

export function computeUserStats(
  user: UserProfile,
  now: Date = new Date()
): ComputedUserStats {
  const todayKey = toDateKey(now);
  const monthPrefix = todayKey.slice(0, 7);
  const prevMonthPrefix = getPreviousMonthPrefix(now);
  const weekBounds = getWeekBounds(now);
  const prevWeekBounds = getPreviousWeekBounds(now);

  let weeklyPoints = 0;
  let prevWeeklyPoints = 0;
  let monthlyPoints = 0;
  let prevMonthlyPoints = 0;
  let allTimePoints = 0;
  let totalPrayersLogged = 0;

  const sortedKeys = Object.keys(user.logs || {}).sort();
  for (const key of sortedKeys) {
    const { points, prayersDone } = scoreDailyLog(user.logs[key]);
    allTimePoints += points;
    totalPrayersLogged += prayersDone;
    if (key.startsWith(monthPrefix)) monthlyPoints += points;
    if (key.startsWith(prevMonthPrefix)) prevMonthlyPoints += points;
    if (key >= weekBounds.startKey && key <= weekBounds.endKey) weeklyPoints += points;
    if (key >= prevWeekBounds.startKey && key <= prevWeekBounds.endKey) prevWeeklyPoints += points;
  }

  const tasbihPoints = user.tasbih?.allTimeTasbihFull ?? 0;
  allTimePoints += tasbihPoints;

  const todayScore = scoreDailyLog(user.logs?.[todayKey]);

  // Daily streak: consecutive days with at least 1 prayer logged (prayed, qaza, or excused).
  // Missing all prayers on a completed calendar day resets the streak back to 0.
  let currentStreak = 0;
  let cursor = new Date(now);
  if (todayScore.prayersDone === 0) {
    cursor = addDays(cursor, -1);
  }
  const maxStreakScan = Math.max(sortedKeys.length + 7, 10000);
  while (currentStreak < maxStreakScan) {
    const k = toDateKey(cursor);
    if (scoreDailyLog(user.logs?.[k]).prayersDone > 0) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  let bestStreak = 0;
  let running = 0;
  let prevUtcMs: number | null = null;
  for (const key of sortedKeys) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || key > todayKey) continue;
    if (scoreDailyLog(user.logs?.[key]).prayersDone > 0) {
      const [y, m, d] = key.split('-').map(Number);
      const curUtcMs = Date.UTC(y, m - 1, d);
      if (prevUtcMs !== null && curUtcMs - prevUtcMs === 86400000) {
        running += 1;
      } else {
        running = 1;
      }
      bestStreak = Math.max(bestStreak, running);
      prevUtcMs = curUtcMs;
    } else {
      running = 0;
      prevUtcMs = null;
    }
  }

  return {
    todayPoints: todayScore.points,
    todayPrayersDone: todayScore.prayersDone,
    weeklyPoints,
    prevWeeklyPoints,
    monthlyPoints,
    prevMonthlyPoints,
    allTimePoints,
    totalPrayersLogged,
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    istiqamahProgress: Math.min(currentStreak, 5),
    goldCrescentUnlocked: bestStreak >= 5 || currentStreak >= 5,
    tasbihPoints,
    allTimeTasbihFull: user.tasbih?.allTimeTasbihFull ?? 0,
    allTimeDhikr: user.tasbih?.allTimeDhikr ?? 0,
  };
}

export function calculateQibla(
  lat: number,
  lng: number
): { bearingDeg: number; cardinal: string; distanceKm: number } {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_LAT);
  const dLambda = toRad(KAABA_LNG - lng);

  const y = Math.sin(dLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(dLambda);
  const bearingDeg = Math.round(((toDeg(Math.atan2(y, x)) % 360) + 360) % 360);

  const R = 6371;
  const dLat = phi2 - phi1;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const distanceKm = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));

  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const cardinal = dirs[Math.round(bearingDeg / 45) % 8];

  return { bearingDeg, cardinal, distanceKm };
}

export const SEASON_TIER_DEFS = [
  { name: 'Bronze I', group: 'Bronze', minStars: 0, starsToNext: 3, icon: '🛡️' },
  { name: 'Bronze II', group: 'Bronze', minStars: 3, starsToNext: 3, icon: '🛡️' },
  { name: 'Bronze III', group: 'Bronze', minStars: 6, starsToNext: 3, icon: '🛡️' },
  { name: 'Silver I', group: 'Silver', minStars: 9, starsToNext: 3, icon: '🛡️' },
  { name: 'Silver II', group: 'Silver', minStars: 12, starsToNext: 3, icon: '🛡️' },
  { name: 'Silver III', group: 'Silver', minStars: 15, starsToNext: 3, icon: '🛡️' },
  { name: 'Gold I', group: 'Gold', minStars: 18, starsToNext: 3, icon: '🏅' },
  { name: 'Gold II', group: 'Gold', minStars: 21, starsToNext: 3, icon: '🏅' },
  { name: 'Gold III', group: 'Gold', minStars: 24, starsToNext: 3, icon: '🏅' },
  { name: 'Gold IV', group: 'Gold', minStars: 27, starsToNext: 3, icon: '🏅' },
  { name: 'Diamond I', group: 'Diamond', minStars: 30, starsToNext: 4, icon: '💎' },
  { name: 'Diamond II', group: 'Diamond', minStars: 34, starsToNext: 4, icon: '💎' },
  { name: 'Diamond III', group: 'Diamond', minStars: 38, starsToNext: 4, icon: '💎' },
  { name: 'Diamond IV', group: 'Diamond', minStars: 42, starsToNext: 4, icon: '💎' },
  { name: 'Heroic', group: 'Heroic', minStars: 46, starsToNext: 10, icon: '⭐' },
  { name: 'Master', group: 'Master', minStars: 56, starsToNext: 20, icon: '👑' },
  { name: 'Grandmaster I', group: 'Grandmaster', minStars: 76, starsToNext: 20, icon: '🌟' },
  { name: 'Grandmaster II', group: 'Grandmaster', minStars: 96, starsToNext: 20, icon: '🌟' },
  { name: 'Grandmaster III', group: 'Grandmaster', minStars: 116, starsToNext: 30, icon: '🌟' },
  { name: 'Ace I', group: 'Ace', minStars: 146, starsToNext: 30, icon: '🎖️' },
  { name: 'Ace II', group: 'Ace', minStars: 176, starsToNext: 40, icon: '🎖️' },
  { name: 'Conqueror', group: 'Conqueror', minStars: 216, starsToNext: 40, icon: '🔥' },
  { name: 'Ultra Conqueror', group: 'Ultra Conqueror', minStars: 256, starsToNext: 34, icon: '⚡' },
  { name: 'Unbelievable', group: 'Unbelievable', minStars: 290, starsToNext: 0, icon: '🏆' },
];

function computeRankForSeasonIdx(
  user: UserProfile,
  seasonIdx: number,
  now: Date
): SeasonalRankInfo {
  const SEASON_DAYS = 60;
  const anchor = new Date(2026, 10, 28);
  const startDate = addDays(anchor, seasonIdx * SEASON_DAYS);
  const endDate = addDays(startDate, SEASON_DAYS - 1);
  const startKey = seasonIdx === 0 ? '2026-11-01' : toDateKey(startDate);
  const endKey = toDateKey(endDate);

  const startLabel = startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const endLabel = endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysRemaining = Math.max(
    0,
    Math.ceil((endDate.getTime() - todayMidnight.getTime()) / 86400000) + 1
  );

  let totalStars = 0;
  for (const [key, log] of Object.entries(user.logs || {})) {
    if (key < startKey || key > endKey) continue;
    for (const p of PRAYER_ORDER) {
      const st = log.prayers?.[p];
      if (st === 'prayed' || st === 'qaza' || st === 'excused') {
        totalStars += 1;
      }
    }
  }

  let tierIndex = 0;
  for (let i = 0; i < SEASON_TIER_DEFS.length; i += 1) {
    if (totalStars >= SEASON_TIER_DEFS[i].minStars) tierIndex = i;
  }

  let isAdminOverride = false;
  if (isAdminUser(user.email, user.isGuest)) {
    const overrideIdx = user.adminRankOverrideTierIndex;
    if (
      typeof overrideIdx === 'number' &&
      Number.isInteger(overrideIdx) &&
      overrideIdx >= 0 &&
      overrideIdx < SEASON_TIER_DEFS.length
    ) {
      tierIndex = overrideIdx;
      isAdminOverride = true;
    } else if (overrideIdx === undefined) {
      tierIndex = SEASON_TIER_DEFS.length - 1;
      isAdminOverride = true;
    }
  }

  const currentTier = SEASON_TIER_DEFS[tierIndex];
  const nextTier = SEASON_TIER_DEFS[tierIndex + 1] ?? null;
  const effectiveStars = isAdminOverride
    ? Math.max(totalStars, currentTier.minStars)
    : totalStars;
  const starsPerTier = currentTier.starsToNext || 5;
  const rawStarsInTier = effectiveStars - currentTier.minStars;
  const starsInTier = isAdminOverride
    ? Math.max(0, Math.min(starsPerTier, rawStarsInTier))
    : rawStarsInTier;

  return {
    seasonLabel: `${startLabel} – ${endLabel}`,
    seasonNumber: seasonIdx + 1,
    daysRemaining,
    totalStars: effectiveStars,
    tierIndex,
    tierName: currentTier.name,
    tierGroup: currentTier.group,
    starsInTier,
    starsPerTier,
    nextTierName: nextTier ? nextTier.name : null,
  };
}

export function computeSeasonalRank(
  user: UserProfile,
  now: Date = new Date()
): SeasonalRankInfo {
  const SEASON_DAYS = 60;
  const anchor = new Date(2026, 10, 28);
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysSinceAnchor = Math.max(
    0,
    Math.floor((todayMidnight.getTime() - anchor.getTime()) / 86400000)
  );
  const currentSeasonIdx = Math.floor(daysSinceAnchor / SEASON_DAYS);
  return computeRankForSeasonIdx(user, currentSeasonIdx, now);
}

export function computeMemberSeasonHistory(
  user: UserProfile,
  now: Date = new Date()
): SeasonalRankInfo[] {
  const SEASON_DAYS = 60;
  const anchor = new Date(2026, 10, 28);
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const currentSeasonIdx = Math.max(
    0,
    Math.floor((todayMidnight.getTime() - anchor.getTime()) / (SEASON_DAYS * 86400000))
  );
  const createdDate = new Date(user.createdAt || now.getTime());
  const createdMidnight = new Date(
    createdDate.getFullYear(),
    createdDate.getMonth(),
    createdDate.getDate()
  );
  let startSeasonIdx = Math.max(
    0,
    Math.floor((createdMidnight.getTime() - anchor.getTime()) / (SEASON_DAYS * 86400000))
  );
  if (startSeasonIdx > currentSeasonIdx) startSeasonIdx = currentSeasonIdx;

  const history: SeasonalRankInfo[] = [];
  for (let s = startSeasonIdx; s <= currentSeasonIdx; s += 1) {
    history.push(computeRankForSeasonIdx(user, s, now));
  }
  return history;
}

export type CalendarDayStatus = 'full_jamaat' | 'partial_jamaat' | 'qaza' | 'missed' | 'none';

/**
 * Classifies a day's prayer ledger for calendar date highlighting:
 * - Any Qaza logged at all (even alongside Jamaat or on a 5/5 day) -> 'qaza' (Yellow)
 * - 5/5 pure Jamaat ('prayed' for all 5 prayers, zero Qaza) -> 'full_jamaat' (Green)
 * - 1..4 prayers done with zero Qaza -> 'partial_jamaat'
 * - 0 prayers done with at least 1 missed -> 'missed'
 */
export function classifyCalendarDayStatus(log: DailyPrayerLog | undefined): CalendarDayStatus {
  if (!log?.prayers) return 'none';
  const hasQaza = PRAYER_ORDER.some((p) => log.prayers[p] === 'qaza');
  if (hasQaza) return 'qaza';

  const sc = scoreDailyLog(log);
  const prayedCount = PRAYER_ORDER.filter((p) => log.prayers[p] === 'prayed').length;
  if (sc.prayersDone === 5 && prayedCount === 5) {
    return 'full_jamaat';
  }
  if (sc.prayersDone > 0) {
    return 'partial_jamaat';
  }
  const hasMissed = PRAYER_ORDER.some((p) => log.prayers[p] === 'missed');
  if (hasMissed) return 'missed';
  return 'none';
}

export function getCalendarDayColors(
  status: CalendarDayStatus,
  isDark: boolean
): { bg?: string; border?: string; text?: string; subText?: string } {
  if (status === 'full_jamaat') {
    return isDark
      ? { bg: 'rgba(203, 213, 225, 0.28)', border: '#CBD5E1', text: '#F8FAFC', subText: '#E2E8F0' }
      : { bg: '#B83B66', border: '#B83B66', text: '#FFFFFF', subText: '#FFE4E9' };
  }
  if (status === 'qaza') {
    return isDark
      ? { bg: 'rgba(250, 204, 21, 0.30)', border: '#FACC15', text: '#FEF9C3', subText: '#FDE047' }
      : { bg: '#FFD9E3', border: '#C94973', text: '#8E4B63', subText: '#8E4B63' };
  }
  if (status === 'partial_jamaat') {
    return isDark
      ? { bg: 'rgba(148, 163, 184, 0.22)', border: 'rgba(203, 213, 225, 0.44)', text: '#F1F5F9', subText: '#CBD5E1' }
      : { bg: '#DFF3EA', border: 'rgba(31, 110, 76, 0.28)', text: '#134731', subText: '#1F6E4C' };
  }
  return {};
}
