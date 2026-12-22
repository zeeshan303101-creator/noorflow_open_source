import { AppLanguage } from '../types/noorflow';

export const APP_LANGUAGES: Array<{ id: AppLanguage; label: string; nativeLabel: string }> = [
  { id: 'default', label: 'Default', nativeLabel: 'Default' },
  { id: 'en', label: 'English', nativeLabel: 'English' },
  { id: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { id: 'ur', label: 'Urdu', nativeLabel: 'اردو' },
  { id: 'ar', label: 'Arabic', nativeLabel: 'العربية' },
];

export type TranslationKey =
  | 'navPrayers'
  | 'navTimings'
  | 'navRanks'
  | 'navAccount'
  | 'greetingPrefix'
  | 'rankingSystem'
  | 'timings'
  | 'checkInDue'
  | 'prayed'
  | 'missed'
  | 'excused'
  | 'month'
  | 'streak'
  | 'today'
  | 'members'
  | 'dailyNamaz'
  | 'prayerAnalysis'
  | 'prayerTimings'
  | 'upcomingPrayer'
  | 'timeRemaining'
  | 'mosqueNoticeBoard'
  | 'jamaatReminders'
  | 'sendTestReminder'
  | 'qiblaCompass'
  | 'useGps'
  | 'startCompass'
  | 'communityLeaderboard'
  | 'weekly'
  | 'monthly'
  | 'accountMenu'
  | 'monthlyCalendar'
  | 'namazTracker'
  | 'digitalTasbih'
  | 'inviteFamily'
  | 'chooseMasjid'
  | 'personalDetails'
  | 'ramadanPlanner'
  | 'reflectionJournal'
  | 'mosqueSchedule'
  | 'homeWidget'
  | 'appSettings'
  | 'logOut'
  | 'deleteAccount'
  | 'cancel';

const DICT: Record<AppLanguage, Record<TranslationKey, string>> = {
  default: {
    navPrayers: 'Prayers',
    navTimings: 'Timings',
    navRanks: 'Ranks',
    navAccount: 'Account',
    greetingPrefix: 'Assalamu Alaikum',
    rankingSystem: 'Ranking System',
    timings: 'Timings',
    checkInDue: 'Check-In Due',
    prayed: 'Prayed',
    missed: 'Missed',
    excused: 'Excused',
    month: 'Month',
    streak: 'Streak',
    today: 'Today',
    members: 'Members',
    dailyNamaz: 'Daily 5 Namaz',
    prayerAnalysis: 'Prayer Analysis',
    prayerTimings: 'Prayer Timings',
    upcomingPrayer: 'Upcoming Prayer',
    timeRemaining: 'Time Remaining',
    mosqueNoticeBoard: 'Mosque Notice Board',
    jamaatReminders: 'Jamaat Reminders',
    sendTestReminder: 'Send Test Reminder',
    qiblaCompass: 'Qibla Compass',
    useGps: 'Use GPS',
    startCompass: 'Start Compass',
    communityLeaderboard: 'Community Leaderboard',
    weekly: 'Weekly',
    monthly: 'Monthly',
    accountMenu: 'Account Menu',
    monthlyCalendar: 'Monthly Prayer Calendar',
    namazTracker: 'Namaz Tracker',
    digitalTasbih: 'Digital Tasbih & Dhikr',
    inviteFamily: 'Invite Family & Friends',
    chooseMasjid: 'Choose Your Masjid',
    personalDetails: 'Personal Details & Emblem',
    ramadanPlanner: 'Ramadan & Sunnah Prep Planner',
    reflectionJournal: 'Daily Self-Reflection Journal',
    mosqueSchedule: 'Mosque Azaan & Jamaat Schedule',
    homeWidget: 'Home Screen Widget',
    appSettings: 'App Settings & Language',
    logOut: 'Log Out',
    deleteAccount: 'Delete Account',
    cancel: 'Cancel',
  },
  en: {
    navPrayers: 'Prayers',
    navTimings: 'Timings',
    navRanks: 'Ranks',
    navAccount: 'Account',
    greetingPrefix: 'Peace be upon you',
    rankingSystem: 'Ranking System',
    timings: 'Schedule',
    checkInDue: 'Check-In Due',
    prayed: 'Prayed',
    missed: 'Missed',
    excused: 'Excused',
    month: 'Month',
    streak: 'Streak',
    today: 'Today',
    members: 'Members',
    dailyNamaz: 'Daily 5 Prayers',
    prayerAnalysis: 'Prayer Analysis',
    prayerTimings: 'Prayer Timings',
    upcomingPrayer: 'Upcoming Prayer',
    timeRemaining: 'Time Remaining',
    mosqueNoticeBoard: 'Mosque Notice Board',
    jamaatReminders: 'Congregation Reminders',
    sendTestReminder: 'Send Test Reminder',
    qiblaCompass: 'Qibla Compass',
    useGps: 'Use GPS',
    startCompass: 'Start Compass',
    communityLeaderboard: 'Community Leaderboard',
    weekly: 'Weekly',
    monthly: 'Monthly',
    accountMenu: 'Account Menu',
    monthlyCalendar: 'Monthly Prayer Calendar',
    namazTracker: 'Missed Prayer Tracker',
    digitalTasbih: 'Digital Tasbih & Dhikr',
    inviteFamily: 'Invite Family & Friends',
    chooseMasjid: 'Choose Your Mosque',
    personalDetails: 'Personal Details & Emblem',
    ramadanPlanner: 'Ramadan & Sunnah Prep Planner',
    reflectionJournal: 'Daily Self-Reflection Journal',
    mosqueSchedule: 'Mosque Azaan & Jamaat Schedule',
    homeWidget: 'Home Screen Widget',
    appSettings: 'App Settings & Language',
    logOut: 'Log Out',
    deleteAccount: 'Delete Account',
    cancel: 'Cancel',
  },
  hi: {
    navPrayers: 'नमाज़',
    navTimings: 'वक़्त',
    navRanks: 'रैंक',
    navAccount: 'अकाउंट',
    greetingPrefix: 'अस्सलामु अलैकुम',
    rankingSystem: 'रैंकिंग सिस्टम',
    timings: 'समय',
    checkInDue: 'चेक-इन बाकी',
    prayed: 'पढ़ी',
    missed: 'छूटी',
    excused: 'माफ़',
    month: 'महीना',
    streak: 'लगातार',
    today: 'आज',
    members: 'मेंबर्स',
    dailyNamaz: 'रोज़ाना 5 नमाज़',
    prayerAnalysis: 'नमाज़ विश्लेषण',
    prayerTimings: 'नमाज़ का वक़्त',
    upcomingPrayer: 'अगली नमाज़',
    timeRemaining: 'बचा समय',
    mosqueNoticeBoard: 'मस्जिद नोटिस बोर्ड',
    jamaatReminders: 'जमात रिमाइंडर',
    sendTestReminder: 'टेस्ट रिमाइंडर भेजें',
    qiblaCompass: 'क़िबला कंपास',
    useGps: 'GPS चुनें',
    startCompass: 'कंपास चलाएँ',
    communityLeaderboard: 'कम्युनिटी लीडरबोर्ड',
    weekly: 'साप्ताहिक',
    monthly: 'मासिक',
    accountMenu: 'अकाउंट मेन्यू',
    monthlyCalendar: 'मासिक नमाज़ कैलेंडर',
    namazTracker: 'कज़ा नमाज़ ट्रैकर',
    digitalTasbih: 'डिजिटल तस्बीह और ज़िक्र',
    inviteFamily: 'परिवार को आमंत्रित करें',
    chooseMasjid: 'अपनी मस्जिद चुनें',
    personalDetails: 'व्यक्तिगत विवरण और लोगो',
    ramadanPlanner: 'रमज़ान व सुन्नत प्लानर',
    reflectionJournal: 'दैनिक मुहासबा जर्नल',
    mosqueSchedule: 'मस्जिद अज़ान व जमात समय',
    homeWidget: 'होम स्क्रीन विजेट',
    appSettings: 'ऐप सेटिंग्स और भाषा',
    logOut: 'लॉगआउट करें',
    deleteAccount: 'अकाउंट हटाएँ',
    cancel: 'रद्द करें',
  },
  ur: {
    navPrayers: 'نمازیں',
    navTimings: 'اوقات',
    navRanks: 'رینک',
    navAccount: 'اکاؤنٹ',
    greetingPrefix: 'السلام علیکم',
    rankingSystem: 'رینکنگ سسٹم',
    timings: 'اوقات',
    checkInDue: 'چیک ان باقی',
    prayed: 'پڑھی',
    missed: 'قضا/چھوٹی',
    excused: 'معذور',
    month: 'مہینہ',
    streak: 'تسلسل',
    today: 'آج',
    members: 'ممبران',
    dailyNamaz: 'روزانہ 5 نمازیں',
    prayerAnalysis: 'نماز کا جائزہ',
    prayerTimings: 'اوقاتِ نماز',
    upcomingPrayer: 'اگلی نماز',
    timeRemaining: 'باقی وقت',
    mosqueNoticeBoard: 'مسجد نوٹس بورڈ',
    jamaatReminders: 'جماعت یاددہانی',
    sendTestReminder: 'ٹیسٹ یاددہانی بھیجیں',
    qiblaCompass: 'قبلہ کمپاس',
    useGps: 'GPS استعمال کریں',
    startCompass: 'کمپاس شروع کریں',
    communityLeaderboard: 'کمیونٹی لیڈربورڈ',
    weekly: 'ہفتہ وار',
    monthly: 'ماہانہ',
    accountMenu: 'اکاؤنٹ مینو',
    monthlyCalendar: 'ماہانہ نماز کیلنڈر',
    namazTracker: 'قضا نماز ٹریکر',
    digitalTasbih: 'ڈیجیٹل تسبیح و ذکر',
    inviteFamily: 'خاندان کو مدعو کریں',
    chooseMasjid: 'اپنی مسجد منتخب کریں',
    personalDetails: 'ذاتی تفصیلات',
    ramadanPlanner: 'رمضان اور سنت پلانر',
    reflectionJournal: 'روزانہ محاسبہ جرنل',
    mosqueSchedule: 'مسجد اذان و جماعت اوقات',
    homeWidget: 'ہوم اسکرین ویجیٹ',
    appSettings: 'ایپ سیٹنگز اور زبان',
    logOut: 'لاگ آؤٹ کریں',
    deleteAccount: 'اکاؤنٹ حذف کریں',
    cancel: 'منسوخ کریں',
  },
  ar: {
    navPrayers: 'الصلوات',
    navTimings: 'المواقيت',
    navRanks: 'المراتب',
    navAccount: 'الحساب',
    greetingPrefix: 'السلام عليكم',
    rankingSystem: 'نظام التصنيف',
    timings: 'المواقيت',
    checkInDue: 'قيد التسجيل',
    prayed: 'صُليت',
    missed: 'فائتة',
    excused: 'معذور',
    month: 'الشهر',
    streak: 'التتابع',
    today: 'اليوم',
    members: 'الأعضاء',
    dailyNamaz: 'الصلوات الخمس',
    prayerAnalysis: 'تحليل الصلوات',
    prayerTimings: 'مواقيت الصلاة',
    upcomingPrayer: 'الصلاة القادمة',
    timeRemaining: 'الوقت المتبقي',
    mosqueNoticeBoard: 'لوحة المسجد',
    jamaatReminders: 'تذكيرات الجماعة',
    sendTestReminder: 'إرسال تذكير تجريبي',
    qiblaCompass: 'بوصلة القبلة',
    useGps: 'استخدام GPS',
    startCompass: 'تشغيل البوصلة',
    communityLeaderboard: 'قائمة المتصدرين',
    weekly: 'أسبوعي',
    monthly: 'شهري',
    accountMenu: 'قائمة الحساب',
    monthlyCalendar: 'التقويم الشهري للصلاة',
    namazTracker: 'متتبع القضاء',
    digitalTasbih: 'المسبحة الرقمية والأذكار',
    inviteFamily: 'دعوة العائلة والأصدقاء',
    chooseMasjid: 'اختر مسجدك',
    personalDetails: 'البيانات الشخصية',
    ramadanPlanner: 'مخطط رمضان والسنن',
    reflectionJournal: 'دفتر المحاسبة اليومي',
    mosqueSchedule: 'جدول الأذان والإقامة',
    homeWidget: 'ودجت الشاشة الرئيسية',
    appSettings: 'الإعدادات واللغة',
    logOut: 'تسجيل الخروج',
    deleteAccount: 'حذف الحساب',
    cancel: 'إلغاء',
  },
};

export function tr(lang: AppLanguage | undefined, key: TranslationKey): string {
  const code = lang && DICT[lang] ? lang : 'default';
  return DICT[code][key] || DICT.default[key];
}
