import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { HapticManager } from '../utils/haptics';
import { useNoorFlow } from '../context/NoorFlowContext';
import { NoorTheme } from '../theme/theme';
import { FloatingGlassModal } from './FloatingGlassModal';
import {
  ISLAMIC_AVATARS,
  isSeasonalAvatarUnlocked,
  SEASONAL_FLAME_AVATARS,
} from '../data/mockData';
import { AvatarBadge } from './AvatarBadge';
import { SlideToConfirm } from './SlideToConfirm';
import { APP_LANGUAGES, tr } from '../data/i18n';
import { Masjid, PrayerName } from '../types/noorflow';
import {
  classifyCalendarDayStatus,
  computeSeasonalRank,
  formatTime12h,
  getCalendarDayColors,
  getPrayerDisplayLabel,
  getPrayerSlot,
  PRAYER_META,
  PRAYER_ORDER,
  scoreDailyLog,
  toDateKey,
} from '../utils/prayerTimes';

export type AccountSubModalKey =
  | null
  | 'calendar'
  | 'invite'
  | 'masjid'
  | 'addMasjid'
  | 'editMasjid'
  | 'personal'
  | 'avatars'
  | 'schedule'
  | 'settings'
  | 'logout'
  | 'delete';

interface AccountSubModalsProps {
  activeModal: AccountSubModalKey;
  onClose: () => void;
}

type RowGlassVariant = 'white' | 'mint' | 'gold' | 'lavender' | 'danger' | 'input';

function getRowGlassStyle(theme: NoorTheme, variant: RowGlassVariant = 'white') {
  if (variant === 'mint') {
    return {
      backgroundColor: theme.emeraldTint,
      borderColor: theme.isDark ? 'rgba(226, 232, 240, 0.48)' : '#FFFFFF',
      shadowColor: theme.isDark ? '#64748B' : '#7E0E3E',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: theme.isDark ? 0.25 : 0.14,
      shadowRadius: 16,
    };
  }
  if (variant === 'gold') {
    return {
      backgroundColor: theme.goldTint,
      borderColor: theme.isDark ? 'rgba(255, 211, 107, 0.45)' : '#FFFFFF',
      shadowColor: theme.isDark ? '#E9A93A' : '#8E4B63',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: theme.isDark ? 0.22 : 0.14,
      shadowRadius: 14,
    };
  }
  if (variant === 'lavender') {
    return {
      backgroundColor: theme.isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(255, 235, 247, 0.72)',
      borderColor: theme.isDark ? 'rgba(255, 255, 255, 0.20)' : '#FFFFFF',
      shadowColor: theme.shadowColor,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: theme.isDark ? 0.24 : 0.08,
      shadowRadius: 14,
    };
  }
  if (variant === 'danger') {
    return {
      backgroundColor: theme.isDark ? theme.dangerLight : 'rgba(255, 218, 214, 0.72)',
      borderColor: theme.isDark ? theme.dangerBorder : '#FFFFFF',
      shadowColor: '#BA1A1A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: theme.isDark ? 0.24 : 0.12,
      shadowRadius: 12,
    };
  }
  if (variant === 'input') {
    return {
      backgroundColor: theme.isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(255, 255, 255, 0.62)',
      borderColor: theme.isDark ? 'rgba(255, 255, 255, 0.22)' : '#FFFFFF',
    };
  }
  return {
    backgroundColor: theme.isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(255, 255, 255, 0.62)',
    borderColor: theme.isDark ? 'rgba(255, 255, 255, 0.20)' : '#FFFFFF',
    shadowColor: theme.shadowColor,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: theme.isDark ? 0.22 : 0.08,
    shadowRadius: 14,
  };
}

const EmeraldGlassButton: React.FC<{
  theme: NoorTheme;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: object;
}> = ({ theme, label, onPress, disabled, icon, style }) => (
  <TouchableOpacity
    style={[
      styles.primaryBtn,
      styles.emeraldGlassBtn,
      { opacity: disabled ? 0.65 : 1 },
      style,
    ]}
    disabled={disabled}
    onPress={onPress}
    activeOpacity={0.85}
  >
    <LinearGradient
      pointerEvents="none"
      colors={theme.emeraldGlassGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
    <LinearGradient
      pointerEvents="none"
      colors={['rgba(255, 255, 255, 0.28)', 'rgba(255, 255, 255, 0)']}
      locations={[0, 0.42]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 12,
        right: 12,
        height: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.56)',
      }}
    />
    {icon ? <Ionicons name={icon} size={18} color="#FFFFFF" /> : null}
    <Text style={styles.primaryBtnText}>{label}</Text>
  </TouchableOpacity>
);

export const AccountSubModals: React.FC<AccountSubModalsProps> = ({ activeModal, onClose }) => {
  const {
    theme,
    now,
    profile,
    googleUser,
    isGuest,
    stats,
    setActiveTab,
    updateProfile,
    openCheckIn,
    masjids,
    activeMasjid,
    setSelectedMasjidId,
    addMasjid,
    updateMasjid,
    removeMasjid,
    logoutAccount,
    resetAccount,
    isAdmin,
  } = useNoorFlow();

  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [calSelectedKey, setCalSelectedKey] = useState(toDateKey(now));
  const [internalModal, setInternalModal] = useState<AccountSubModalKey>(null);
  const [lockToast, setLockToast] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteStep, setDeleteStep] = useState<'confirm' | 'slide'>('confirm');
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedModalKeyRef = useRef<string | null>(null);
  const handleCloseAllRef = useRef<() => void>(() => {});

  const currentModal: AccountSubModalKey = internalModal ?? activeModal;

  const handleCloseAll = () => {
    setInternalModal(null);
    setEditingMasjidId(null);
    setDeleteStep('confirm');
    initializedModalKeyRef.current = null;
    onClose();
  };
  handleCloseAllRef.current = handleCloseAll;

  useEffect(() => {
    if (!currentModal) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleCloseAllRef.current();
      return true;
    });
    return () => sub.remove();
  }, [currentModal]);

  const handleDeleteCancelToHome = () => {
    handleCloseAll();
    setActiveTab('prayers');
  };

  const showLockToast = (msg: string) => {
    setLockToast(msg);
    if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    lockTimerRef.current = setTimeout(() => setLockToast(null), 3600);
  };

  useEffect(() => {
    setInternalModal(null);
    setEditingMasjidId(null);
    setDeleteStep('confirm');
    setLockToast(null);
    return () => {
      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    };
  }, [activeModal]);

  const [editingMasjidId, setEditingMasjidId] = useState<string | null>(null);
  const targetEditMasjid =
    (editingMasjidId ? masjids.find((m) => m.id === editingMasjidId) : undefined) || activeMasjid;

  const [nameInput, setNameInput] = useState(profile.name);
  const [ageInput, setAgeInput] = useState(String(profile.age));
  const [newMasjidName, setNewMasjidName] = useState('');
  const [newStreetMark, setNewStreetMark] = useState('');
  const [newMasjidCity, setNewMasjidCity] = useState(profile.cityName.split(',')[0]?.trim() || 'Muzaffarpur');
  const [newMasjidState, setNewMasjidState] = useState('Bihar');
  const [newMasjidCountry, setNewMasjidCountry] = useState('India');
  const [newScheduleDate, setNewScheduleDate] = useState('');
  const [newAnnouncement, setNewAnnouncement] = useState('');
  const [fajrA, setFajrA] = useState('05:15');
  const [fajrJ, setFajrJ] = useState('05:45');
  const [dhuhrA, setDhuhrA] = useState('13:00');
  const [dhuhrJ, setDhuhrJ] = useState('13:30');
  const [asrA, setAsrA] = useState('15:45');
  const [asrJ, setAsrJ] = useState('16:00');
  const [maghribA, setMaghribA] = useState('17:40');
  const [maghribJ, setMaghribJ] = useState('17:45');
  const [ishaA, setIshaA] = useState('19:30');
  const [ishaJ, setIshaJ] = useState('20:00');
  const [jummahA, setJummahA] = useState('12:30');
  const [jummahJ, setJummahJ] = useState('13:15');

  const confirmRemoveMasjid = (m: Masjid, closeAfter = false) => {
    if (masjids.length <= 1) {
      showLockToast('At least 1 masjid must remain active.');
      return;
    }
    Alert.alert(
      'Remove Masjid',
      `Remove "${m.name}" from NoorFlow? This updates all members on the bell feed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            await removeMasjid(m);
            showLockToast(`Removed ${m.name}`);
            if (closeAfter) handleCloseAll();
          },
        },
      ]
    );
  };

  useEffect(() => {
    if (!currentModal) {
      initializedModalKeyRef.current = null;
      return;
    }
    const targetKey =
      currentModal === 'editMasjid' ? `editMasjid:${targetEditMasjid?.id ?? ''}` : currentModal;
    if (initializedModalKeyRef.current === targetKey) {
      // Do NOT overwrite user input on periodic background poll / clock refreshes!
      return;
    }
    initializedModalKeyRef.current = targetKey;

    if (currentModal === 'personal') {
      setNameInput(profile.name);
      setAgeInput(String(profile.age));
    } else if (currentModal === 'editMasjid' && targetEditMasjid) {
      setNewMasjidName(targetEditMasjid.name || '');
      setNewStreetMark(targetEditMasjid.streetMark || '');
      setNewMasjidCity(targetEditMasjid.city || profile.cityName.split(',')[0]?.trim() || 'Muzaffarpur');
      setNewMasjidState(targetEditMasjid.state || '');
      setNewMasjidCountry(targetEditMasjid.country || '');
      setNewScheduleDate(targetEditMasjid.scheduleDate || '');
      setNewAnnouncement(targetEditMasjid.announcement || '');
      setFajrA(targetEditMasjid.timings.fajr.azaan);
      setFajrJ(targetEditMasjid.timings.fajr.jamaat);
      setDhuhrA(targetEditMasjid.timings.dhuhr.azaan);
      setDhuhrJ(targetEditMasjid.timings.dhuhr.jamaat);
      setAsrA(targetEditMasjid.timings.asr.azaan);
      setAsrJ(targetEditMasjid.timings.asr.jamaat);
      setMaghribA(targetEditMasjid.timings.maghrib.azaan);
      setMaghribJ(targetEditMasjid.timings.maghrib.jamaat);
      setIshaA(targetEditMasjid.timings.isha.azaan);
      setIshaJ(targetEditMasjid.timings.isha.jamaat);
      setJummahA(targetEditMasjid.jummahAzaan || targetEditMasjid.timings.dhuhr.azaan);
      setJummahJ(targetEditMasjid.jummahJamaat || targetEditMasjid.timings.dhuhr.jamaat);
    } else if (currentModal === 'addMasjid') {
      setNewMasjidName('');
      setNewStreetMark('');
      setNewMasjidCity(profile.cityName.split(',')[0]?.trim() || 'Muzaffarpur');
      setNewMasjidState('Bihar');
      setNewMasjidCountry('India');
      setNewScheduleDate('');
      setNewAnnouncement('');
      setFajrA('05:15');
      setFajrJ('05:45');
      setDhuhrA('13:00');
      setDhuhrJ('13:30');
      setAsrA('15:45');
      setAsrJ('16:00');
      setMaghribA('17:40');
      setMaghribJ('17:45');
      setIshaA('19:30');
      setIshaJ('20:00');
      setJummahA('12:30');
      setJummahJ('13:15');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentModal, targetEditMasjid?.id]);

  if (!currentModal) return null;

  const lang = profile.language;
  const mintFg = theme.isDark ? '#E2E8F0' : theme.emeraldDeep;
  const mutedPlaceholder = theme.isDark ? 'rgba(183, 190, 221, 0.72)' : 'rgba(86, 65, 70, 0.55)';
  const mySeasonRank = computeSeasonalRank(profile, now);
  const year = now.getFullYear();
  const totalCalDays = new Date(year, calMonth + 1, 0).getDate();
  const leadingBlanks = new Date(year, calMonth, 1).getDay();

  const NOORFLOW_DOWNLOAD_URL =
    'https://play.google.com/store/apps/details?id=com.noorflow.app';

  const handleShareInvite = async () => {
    try {
      await Share.share({
        title: 'Download NoorFlow App',
        message: `Join me on NoorFlow to track daily 5 Salah, Masjid timings & community rankings!\n\nDownload on Google Play:\n${NOORFLOW_DOWNLOAD_URL}`,
        url: NOORFLOW_DOWNLOAD_URL,
      });
    } catch {
      // Ignore canceled or unavailable share sheets
    }
  };

  const modalTitle =
    currentModal === 'calendar'
      ? tr(lang, 'monthlyCalendar')
      : currentModal === 'invite'
        ? tr(lang, 'inviteFamily')
        : currentModal === 'masjid'
          ? tr(lang, 'chooseMasjid')
          : currentModal === 'addMasjid'
            ? 'Add New Masjid'
            : currentModal === 'editMasjid'
              ? 'Edit Masjid & Timings'
              : currentModal === 'personal'
                ? tr(lang, 'personalDetails')
                : currentModal === 'avatars'
                  ? 'Explore Avatars & Season Ring Unlocks'
                  : currentModal === 'schedule'
                    ? tr(lang, 'mosqueSchedule')
                    : currentModal === 'settings'
                      ? tr(lang, 'appSettings')
                      : currentModal === 'logout'
                        ? 'Confirm Sign Out'
                        : isGuest
                          ? 'Clear Guest Data'
                          : tr(lang, 'deleteAccount');

  return (
    <FloatingGlassModal
      visible={Boolean(currentModal)}
      onClose={handleCloseAll}
      theme={theme}
      title={modalTitle}
      subtitle={currentModal === 'logout' ? 'Slide to prevent accidental logout' : undefined}
      footerSlot={
        lockToast ? (
          <TouchableOpacity
            activeOpacity={0.95}
            onPress={() => setLockToast(null)}
            style={[
              styles.bottomToast,
              theme.isDark && {
                backgroundColor: theme.surfaceOpaque,
                borderColor: theme.borderStrong,
                shadowColor: '#000000',
              },
            ]}
          >
            <Text style={[styles.bottomToastText, theme.isDark && { color: theme.textPrimary }]}>
              {lockToast}
            </Text>
          </TouchableOpacity>
        ) : undefined
      }
    >
            {currentModal === 'calendar' && (
              <View style={{ gap: 10 }}>
                <Text style={[styles.desc, { color: theme.textMuted }]}>
                  Tap any month & date to inspect · {stats.monthlyPoints} pts this month
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(
                      (mLbl, idx) => (
                        <TouchableOpacity
                          key={mLbl}
                          style={[
                            styles.chipBtn,
                            getRowGlassStyle(theme, calMonth === idx ? 'mint' : 'white'),
                          ]}
                          onPress={() => setCalMonth(idx)}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: calMonth === idx ? mintFg : theme.text }}>
                            {mLbl}
                          </Text>
                        </TouchableOpacity>
                      )
                    )}
                  </View>
                </ScrollView>

                <View style={styles.calGrid}>
                  {Array.from({ length: leadingBlanks }).map((_, i) => (
                    <View key={`b-${i}`} style={styles.calCellEmpty} />
                  ))}
                  {Array.from({ length: totalCalDays }, (_, i) => {
                    const day = i + 1;
                    const key = `${year}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const log = profile.logs?.[key];
                    const sc = scoreDailyLog(log);
                    const dayStatus = classifyCalendarDayStatus(log);
                    const calColors = getCalendarDayColors(dayStatus, theme.isDark);
                    const sel = key === calSelectedKey;
                    const cellBg =
                      calColors.bg ??
                        (dayStatus === 'missed'
                          ? theme.isDark
                            ? theme.dangerLight
                            : 'rgba(255, 218, 214, 0.65)'
                          : theme.isDark
                            ? 'rgba(255, 255, 255, 0.08)'
                            : 'rgba(255, 255, 255, 0.56)');
                    const cellBorder = sel
                      ? mintFg
                      : calColors.border ??
                        (dayStatus === 'missed'
                          ? theme.isDark
                            ? theme.dangerBorder
                            : '#FFFFFF'
                          : theme.isDark
                            ? 'rgba(255, 255, 255, 0.18)'
                            : '#FFFFFF');
                    return (
                      <TouchableOpacity
                        key={key}
                        onPress={() => setCalSelectedKey(key)}
                        style={[
                          styles.calCell,
                          {
                            backgroundColor: cellBg,
                            borderColor: cellBorder,
                            borderWidth: sel ? 2 : 1,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: calColors.text || theme.text }}>
                          {day}
                        </Text>
                        <Text style={{ fontSize: 9, fontWeight: '700', color: calColors.subText || theme.textMuted }}>
                          {sc.prayersDone > 0 ? `${sc.prayersDone}/5` : '·'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={[styles.blockCard, getRowGlassStyle(theme, 'white')]}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text, marginBottom: 8 }}>
                    {calSelectedKey} · Tap any prayer to log
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {PRAYER_ORDER.map((p) => {
                      const st = profile.logs?.[calSelectedKey]?.prayers?.[p];
                      const boxVariant: RowGlassVariant =
                        st === 'prayed' ? 'mint' : st === 'qaza' ? 'gold' : st === 'missed' ? 'danger' : 'white';
                      const subFg = st === 'prayed' ? mintFg : st === 'qaza' ? theme.goldText : theme.textMuted;
                      return (
                        <TouchableOpacity
                          key={p}
                          onPress={() => {
                            handleCloseAll();
                            openCheckIn(calSelectedKey, p);
                          }}
                          style={[styles.miniPrayerBox, getRowGlassStyle(theme, boxVariant)]}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.text }}>
                            {PRAYER_META[p].label.replace(' (Zohar)', '')}
                          </Text>
                          <Text style={{ fontSize: 9.5, fontWeight: '700', color: subFg }}>
                            {st === 'prayed' ? '+10' : st === 'qaza' ? '+5' : st || 'Due'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>
            )}

            {currentModal === 'invite' && (
              <View style={{ gap: 12 }}>
                <Text style={[styles.desc, { color: theme.textMuted }]}>
                  Encourage your loved ones to stay consistent with all 5 daily prayers on NoorFlow.
                </Text>
                <View
                  style={[
                    {
                      borderRadius: 14,
                      borderWidth: 1,
                      padding: 12,
                      gap: 4,
                    },
                    getRowGlassStyle(theme, 'lavender'),
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
                    Google Play Store Link
                  </Text>
                  <Text
                    selectable
                    style={{ fontSize: 12, color: mintFg, fontWeight: '700' }}
                  >
                    {NOORFLOW_DOWNLOAD_URL}
                  </Text>
                </View>
                <EmeraldGlassButton
                  theme={theme}
                  icon="share-social-outline"
                  label="Share NoorFlow Invite & Link"
                  onPress={handleShareInvite}
                />
              </View>
            )}

            {currentModal === 'masjid' && (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
                    {masjids.length} {masjids.length === 1 ? 'Masjid' : 'Masjids'} available
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.chipBtn,
                      getRowGlassStyle(theme, 'mint'),
                      { paddingVertical: 6 },
                    ]}
                    onPress={() => setInternalModal('addMasjid')}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: mintFg }}>
                      + Add New Masjid
                    </Text>
                  </TouchableOpacity>
                </View>
                {masjids.map((m) => {
                  const selected = m.id === activeMasjid.id;
                  return (
                    <View
                      key={m.id}
                      style={[
                        styles.rowCard,
                        getRowGlassStyle(theme, selected ? 'mint' : 'white'),
                      ]}
                    >
                      <TouchableOpacity
                        style={{ flex: 1, paddingRight: 8 }}
                        onPress={async () => {
                          await setSelectedMasjidId(m.id);
                          handleCloseAll();
                        }}
                        activeOpacity={0.75}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Text style={[styles.rowTitle, { color: theme.text }]}>{m.name}</Text>
                          {selected ? (
                            <Ionicons name="checkmark-circle" size={16} color={mintFg} />
                          ) : null}
                        </View>
                        <Text style={{ fontSize: 12, color: theme.textMuted }}>
                          {[m.streetMark, m.city || 'Community'].filter(Boolean).join(', ')} · Fajr{' '}
                          {formatTime12h(m.timings.fajr.jamaat)}
                        </Text>
                        {m.scheduleDate ? (
                          <Text style={{ fontSize: 11, fontWeight: '700', color: mintFg, marginTop: 2 }}>
                            📅 {m.scheduleDate}
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <TouchableOpacity
                          style={[
                            styles.chipBtn,
                            getRowGlassStyle(theme, 'lavender'),
                            { paddingHorizontal: 8, paddingVertical: 6 },
                          ]}
                          onPress={() => {
                            setEditingMasjidId(m.id);
                            setInternalModal('editMasjid');
                          }}
                          hitSlop={6}
                        >
                          <Ionicons name="create-outline" size={16} color={theme.isDark ? '#C4B5FD' : theme.purple} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.chipBtn,
                            getRowGlassStyle(theme, 'danger'),
                            {
                              paddingHorizontal: 8,
                              paddingVertical: 6,
                              opacity: masjids.length <= 1 ? 0.45 : 1,
                            },
                          ]}
                          onPress={() => confirmRemoveMasjid(m)}
                          hitSlop={6}
                        >
                          <Ionicons name="trash-outline" size={16} color={theme.danger} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {(currentModal === 'addMasjid' || currentModal === 'editMasjid') && (
              <View style={{ gap: 10 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
                  Masjid Details & Location
                </Text>
                <TextInput
                  style={[styles.input, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                  placeholder="Masjid Name (e.g. Masjid Al-Huda)"
                  placeholderTextColor={mutedPlaceholder}
                  value={newMasjidName}
                  onChangeText={setNewMasjidName}
                />
                <TextInput
                  style={[styles.input, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                  placeholder="Location / Street Mark (e.g. Near Station Road)"
                  placeholderTextColor={mutedPlaceholder}
                  value={newStreetMark}
                  onChangeText={setNewStreetMark}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    style={[styles.smallInput, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                    placeholder="City"
                    placeholderTextColor={mutedPlaceholder}
                    value={newMasjidCity}
                    onChangeText={setNewMasjidCity}
                  />
                  <TextInput
                    style={[styles.smallInput, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                    placeholder="State"
                    placeholderTextColor={mutedPlaceholder}
                    value={newMasjidState}
                    onChangeText={setNewMasjidState}
                  />
                </View>
                <TextInput
                  style={[styles.input, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                  placeholder="Country (e.g. India)"
                  placeholderTextColor={mutedPlaceholder}
                  value={newMasjidCountry}
                  onChangeText={setNewMasjidCountry}
                />
                <TextInput
                  style={[styles.input, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                  placeholder="Effective / Schedule Date (e.g. 01 Dec 2026)"
                  placeholderTextColor={mutedPlaceholder}
                  value={newScheduleDate}
                  onChangeText={setNewScheduleDate}
                />
                <TextInput
                  style={[styles.input, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                  placeholder="Mosque Announcement (e.g. Weekly Tafsir after Maghrib)"
                  placeholderTextColor={mutedPlaceholder}
                  value={newAnnouncement}
                  onChangeText={setNewAnnouncement}
                />
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, marginTop: 4 }}>
                  24h Timings (Azaan / Jamaat):
                </Text>
                {[
                  ['Fajr', fajrA, setFajrA, fajrJ, setFajrJ],
                  ['Dhuhr', dhuhrA, setDhuhrA, dhuhrJ, setDhuhrJ],
                  ['Asr', asrA, setAsrA, asrJ, setAsrJ],
                  ['Maghrib', maghribA, setMaghribA, maghribJ, setMaghribJ],
                  ['Isha', ishaA, setIshaA, ishaJ, setIshaJ],
                  ['Jummah', jummahA, setJummahA, jummahJ, setJummahJ],
                ].map(([lbl, aVal, setA, jVal, setJ]) => (
                  <View key={lbl as string} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ width: 62, fontSize: 12.5, fontWeight: '700', color: theme.text }}>
                      {lbl as string}
                    </Text>
                    <TextInput
                      style={[styles.smallInput, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                      value={aVal as string}
                      onChangeText={setA as (v: string) => void}
                      placeholder="Azaan"
                      placeholderTextColor={mutedPlaceholder}
                    />
                    <TextInput
                      style={[styles.smallInput, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                      value={jVal as string}
                      onChangeText={setJ as (v: string) => void}
                      placeholder="Jamaat"
                      placeholderTextColor={mutedPlaceholder}
                    />
                  </View>
                ))}
                <EmeraldGlassButton
                  theme={theme}
                  label={currentModal === 'editMasjid' ? 'Update Masjid & Notify Community' : 'Save & Select Masjid'}
                  style={{ marginTop: 4 }}
                  onPress={async () => {
                    if (!newMasjidName.trim()) {
                      Alert.alert('Required', 'Please enter the Masjid name.');
                      return;
                    }
                    const payload: Masjid = {
                      id: currentModal === 'editMasjid' ? targetEditMasjid.id : `masjid-${Date.now()}`,
                      name: newMasjidName.trim(),
                      streetMark: newStreetMark.trim() || undefined,
                      city: newMasjidCity.trim() || 'Muzaffarpur',
                      state: newMasjidState.trim() || undefined,
                      country: newMasjidCountry.trim() || undefined,
                      scheduleDate: newScheduleDate.trim() || undefined,
                      announcement: newAnnouncement.trim() || 'Daily Jamaat congregation.',
                      jummahAzaan: jummahA,
                      jummahJamaat: jummahJ,
                      timings: {
                        fajr: { azaan: fajrA, jamaat: fajrJ },
                        dhuhr: { azaan: dhuhrA, jamaat: dhuhrJ },
                        asr: { azaan: asrA, jamaat: asrJ },
                        maghrib: { azaan: maghribA, jamaat: maghribJ },
                        isha: { azaan: ishaA, jamaat: ishaJ },
                      },
                    };
                    if (currentModal === 'editMasjid') {
                      await updateMasjid(payload);
                    } else {
                      await addMasjid(payload);
                    }
                    handleCloseAll();
                  }}
                />
                {currentModal === 'editMasjid' && masjids.length > 1 ? (
                  <TouchableOpacity
                    style={[
                      styles.primaryBtn,
                      getRowGlassStyle(theme, 'danger'),
                      { borderWidth: 1 },
                    ]}
                    onPress={() => confirmRemoveMasjid(targetEditMasjid, true)}
                  >
                    <Ionicons name="trash-outline" size={16} color={theme.danger} />
                    <Text style={[styles.primaryBtnText, { color: theme.danger }]}>Remove This Masjid</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )}

            {currentModal === 'personal' && (
              <View style={{ gap: 12 }}>
                <TextInput
                  style={[styles.input, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                  placeholder="Display Name"
                  placeholderTextColor={mutedPlaceholder}
                  value={nameInput}
                  onChangeText={setNameInput}
                />
                <TextInput
                  style={[styles.input, { color: theme.text }, getRowGlassStyle(theme, 'input')]}
                  placeholder="Age"
                  placeholderTextColor={mutedPlaceholder}
                  keyboardType="numeric"
                  value={ageInput}
                  onChangeText={setAgeInput}
                />
                <EmeraldGlassButton
                  theme={theme}
                  label="Save Profile"
                  onPress={async () => {
                    await updateProfile({
                      name: nameInput.trim() || profile.name,
                      age: parseInt(ageInput, 10) || profile.age,
                    });
                    handleCloseAll();
                  }}
                />
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, lineHeight: 17 }}>
                    {isGuest
                      ? '💡 Currently in Guest Mode. Tap "Login into your Google Account" on the Account screen anytime to save your streak and restore across devices.'
                      : `💡 Synced with your Google account${googleUser?.email || profile.email ? ` (${googleUser?.email || profile.email})` : ''}. Use Log Out in Account anytime to switch Gmail accounts without losing progress.`}
                  </Text>
              </View>
            )}

            {currentModal === 'avatars' && (
              <View style={{ gap: 16 }}>
                <View>
                  <Text style={[styles.avatarSectionTitle, { color: theme.text }]}>
                    Starter Avatars (15 Unlocked)
                  </Text>
                  <View style={styles.avatarGrid}>
                    {ISLAMIC_AVATARS.map((av) => {
                      const selected = av.id === profile.emblemId;
                      return (
                        <TouchableOpacity
                          key={av.id}
                          style={[
                            styles.avatarItem,
                            getRowGlassStyle(theme, selected ? 'mint' : 'white'),
                          ]}
                          onPress={async () => {
                            await updateProfile({ emblemId: av.id });
                            handleCloseAll();
                          }}
                        >
                          <AvatarBadge emblemId={av.id} size={52} goldRing={selected} />
                          <Text style={[styles.avName, { color: selected ? mintFg : theme.text }]} numberOfLines={2}>
                            {av.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View>
                  <View style={[styles.seasonInfoCard, getRowGlassStyle(theme, 'gold')]}>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.goldText }}>
                      {isAdmin
                        ? '👑 Admin Full Access · All 15 Crescent Ring Avatars Unlocked'
                        : `✨ Season Crescent Ring Avatars (${SEASONAL_FLAME_AVATARS.filter((a) => isSeasonalAvatarUnlocked(a.id, mySeasonRank.tierIndex, profile.avatarTrialStartedAt, now.getTime(), false)).length}/15 Unlocked)`}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textPrimary, marginTop: 3, lineHeight: 16 }}>
                      {isAdmin
                        ? 'All Grandmaster through Unbelievable seasonal crescent-ring avatars and badges are unlocked for your Admin account.'
                        : 'Grandmaster: 3 · Conqueror: +3 · Ultra Conqueror: +3 · Unbelievable: All 15'}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: mintFg, marginTop: 3 }}>
                      2-Month Season Unlock (Season {mySeasonRank.seasonNumber} · {mySeasonRank.daysRemaining}d left) — Re-locks on Reset!
                    </Text>
                  </View>

                  <View style={styles.avatarGrid}>
                    {SEASONAL_FLAME_AVATARS.map((av) => {
                      const unlocked = isSeasonalAvatarUnlocked(
                        av.id,
                        mySeasonRank.tierIndex,
                        profile.avatarTrialStartedAt,
                        now.getTime(),
                        isAdmin
                      );
                      const selected = unlocked && av.id === profile.emblemId;
                      const cardVariant: RowGlassVariant = !unlocked ? 'white' : selected ? 'mint' : 'gold';
                      return (
                        <TouchableOpacity
                          key={av.id}
                          activeOpacity={0.8}
                          style={[
                            styles.avatarItem,
                            getRowGlassStyle(theme, cardVariant),
                            { opacity: unlocked ? 1 : 0.82 },
                          ]}
                          onPress={async () => {
                            if (!unlocked) {
                              HapticManager.warning();
                              const targetTier = av.requiredRankName || 'Grandmaster';
                              const msg = `🔒 “Consistency in Salah illuminates the heart.” Unlocks when you reach ${targetTier} tier! (Current: ${mySeasonRank.tierName})`;
                              showLockToast(msg);
                              return;
                            }
                            await updateProfile({ emblemId: av.id });
                            handleCloseAll();
                          }}
                        >
                          <View style={{ position: 'relative' }}>
                            <AvatarBadge
                              emblemId={av.id}
                              size={52}
                              goldRing={selected}
                              seasonTierIndex={unlocked ? Math.max(mySeasonRank.tierIndex, av.requiredTierIndex ?? 23) : av.requiredTierIndex}
                              trialStartedAt={profile.avatarTrialStartedAt}
                              nowMs={now.getTime()}
                              ignoreSeasonLock
                              disableFlame={!unlocked}
                              allowAdminUnlock={isAdmin}
                            />
                            {!unlocked && (
                              <View style={styles.lockOverlay}>
                                <Ionicons name="lock-closed" size={20} color="#FFF" />
                              </View>
                            )}
                          </View>
                          <Text style={[styles.avName, { color: theme.text }]} numberOfLines={2}>
                            {av.name}
                          </Text>
                          <View
                            style={[
                              styles.lockTag,
                              {
                                backgroundColor: unlocked
                                  ? theme.emeraldTint
                                  : theme.isDark
                                    ? 'rgba(255, 255, 255, 0.12)'
                                    : 'rgba(255, 255, 255, 0.56)',
                                borderColor: unlocked
                                  ? theme.isDark
                                    ? 'rgba(226, 232, 240, 0.48)'
                                    : '#FFFFFF'
                                  : theme.isDark
                                    ? 'rgba(255, 211, 107, 0.42)'
                                    : '#FFFFFF',
                              },
                            ]}
                          >
                            <Text
                              style={{
                                fontSize: 10,
                                fontWeight: '800',
                                color: unlocked ? mintFg : theme.goldText,
                              }}
                              numberOfLines={1}
                            >
                              {unlocked
                                ? selected
                                  ? '✓ Active'
                                  : '✨ Unlocked'
                                : `🔒 ${av.requiredRankName}`}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>
            )}

            {currentModal === 'schedule' && (
              <View style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', letterSpacing: 0.6, color: theme.textSecondary }}>
                    SELECT MASJID ({masjids.length})
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.chipBtn,
                      {
                        backgroundColor: theme.isDark ? theme.inkPrimary : theme.primary,
                        borderColor: theme.isDark ? theme.inkPrimary : theme.primary,
                        borderRadius: 999,
                        paddingVertical: 6,
                        paddingHorizontal: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      },
                    ]}
                    onPress={() => setInternalModal('addMasjid')}
                  >
                    <Ionicons name="add" size={14} color={theme.isDark ? '#1C2331' : '#FFFFFF'} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: theme.isDark ? '#1C2331' : '#FFFFFF' }}>
                      Add Masjid
                    </Text>
                  </TouchableOpacity>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
                >
                  {masjids.map((m) => {
                    const selected = m.id === activeMasjid.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[
                          styles.chipBtn,
                          selected
                            ? {
                                backgroundColor: theme.isDark ? theme.inkPrimary : theme.primary,
                                borderColor: theme.isDark ? theme.inkPrimary : theme.primary,
                                borderRadius: 999,
                              }
                            : [getRowGlassStyle(theme, 'white'), { borderRadius: 999 }],
                        ]}
                        onPress={() => setSelectedMasjidId(m.id)}
                      >
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: '600',
                            color: selected ? (theme.isDark ? '#1C2331' : '#FFFFFF') : theme.text,
                          }}
                        >
                          {m.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textSecondary }}>
                  {activeMasjid.name} · {[activeMasjid.streetMark, activeMasjid.city || profile.cityName].filter(Boolean).join(', ')}
                </Text>

                {PRAYER_ORDER.map((p: PrayerName) => {
                  const slot = getPrayerSlot(activeMasjid, p, now);
                  const disp = getPrayerDisplayLabel(p, now);
                  const nextPrayer = PRAYER_ORDER.find((candidate) => {
                    const s = getPrayerSlot(activeMasjid, candidate, now);
                    const [h, m] = s.jamaat.split(':').map(Number);
                    const nowMin = now.getHours() * 60 + now.getMinutes();
                    return (h || 0) * 60 + (m || 0) > nowMin;
                  }) ?? 'fajr';
                  const isNext = nextPrayer === p;
                  const iconName: keyof typeof Ionicons.glyphMap =
                    p === 'fajr'
                      ? 'partly-sunny-outline'
                      : p === 'dhuhr'
                        ? 'sunny-outline'
                        : p === 'asr'
                          ? 'sunny'
                          : p === 'maghrib'
                            ? 'cloudy-night-outline'
                            : 'moon-outline';
                  return (
                    <View
                      key={p}
                      style={[
                        styles.rowCard,
                        isNext
                          ? {
                              backgroundColor: theme.isDark ? 'rgba(241, 154, 89, 0.16)' : 'rgba(255, 236, 240, 0.82)',
                              borderColor: theme.isDark ? 'rgba(241, 154, 89, 0.42)' : 'rgba(255, 255, 255, 0.90)',
                            }
                          : getRowGlassStyle(theme, 'white'),
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                        <View
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 12,
                            backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.85)',
                            borderWidth: 1,
                            borderColor: theme.isDark ? 'rgba(255,255,255,0.20)' : '#FFFFFF',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Ionicons
                            name={iconName}
                            size={17}
                            color={
                              isNext
                                ? theme.goldText
                                : p === 'asr'
                                  ? theme.purple
                                  : theme.isDark
                                    ? theme.inkPrimary
                                    : theme.primary
                            }
                          />
                        </View>
                        <Text style={[styles.rowTitle, { color: theme.text }]}>
                          {disp.label.replace(' (Zohar)', '')}
                        </Text>
                        {isNext && (
                          <View
                            style={{
                              backgroundColor: theme.isDark ? theme.softPeach : '#FFD9E3',
                              paddingHorizontal: 8,
                              paddingVertical: 1.5,
                              borderRadius: 999,
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '600', color: theme.goldText }}>Next</Text>
                          </View>
                        )}
                      </View>
                      <Text style={{ fontSize: 12.5, color: theme.textSecondary, fontVariant: ['tabular-nums'] }}>
                        {formatTime12h(slot.azaan)} ·{' '}
                        <Text style={{ fontWeight: '700', color: isNext ? theme.goldText : theme.text }}>
                          {formatTime12h(slot.jamaat)}
                        </Text>
                      </Text>
                    </View>
                  );
                })}

                {activeMasjid.jummahJamaat ? (
                  <View style={[styles.rowCard, getRowGlassStyle(theme, 'white')]}>
                    <Text style={[styles.rowTitle, { color: theme.text }]}>Jumu&apos;ah Congregation</Text>
                    <Text style={{ fontSize: 12.5, color: theme.textSecondary, fontVariant: ['tabular-nums'] }}>
                      Azaan {formatTime12h(activeMasjid.jummahAzaan)} ·{' '}
                      <Text style={{ fontWeight: '700', color: theme.text }}>
                        {formatTime12h(activeMasjid.jummahJamaat)}
                      </Text>
                    </Text>
                  </View>
                ) : null}
              </View>
            )}

            {currentModal === 'settings' && (
              <View style={{ gap: 14 }}>
                <View
                  style={[
                    styles.rowCard,
                    getRowGlassStyle(theme, 'white'),
                  ]}
                >
                  <Text style={[styles.rowTitle, { color: theme.text }]}>Chat Sound & Haptics</Text>
                  <Switch
                    value={profile.chatHapticsEnabled ?? true}
                    onValueChange={(v) => updateProfile({ chatHapticsEnabled: v, chatSoundEnabled: v })}
                    trackColor={{
                      false: theme.isDark ? 'rgba(255, 255, 255, 0.16)' : '#F9E3E6',
                      true: theme.isDark ? '#CBD5E1' : theme.primary,
                    }}
                    thumbColor="#FFFFFF"
                    ios_backgroundColor={theme.isDark ? 'rgba(255, 255, 255, 0.16)' : '#F9E3E6'}
                  />
                </View>
                <Text style={[styles.rowTitle, { color: theme.text }]}>App Language</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {APP_LANGUAGES.map((l) => {
                    const selected = (profile.language || 'default') === l.id;
                    return (
                      <TouchableOpacity
                        key={l.id}
                        style={[
                          styles.chipBtn,
                          getRowGlassStyle(theme, selected ? 'mint' : 'white'),
                        ]}
                        onPress={() => updateProfile({ language: l.id })}
                      >
                        <Text style={{ color: selected ? mintFg : theme.text, fontWeight: '700', fontSize: 13 }}>
                          {l.nativeLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {currentModal === 'logout' && (
              <View style={{ gap: 14 }}>
                <View
                  style={[
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      padding: 12,
                      borderRadius: 18,
                      borderWidth: 1,
                    },
                    getRowGlassStyle(theme, 'white'),
                  ]}
                >
                  <AvatarBadge
                    emblemId={profile.emblemId}
                    size={42}
                    goldRing={stats.goldCrescentUnlocked || isAdmin}
                    seasonTierIndex={mySeasonRank.tierIndex}
                    trialStartedAt={profile.avatarTrialStartedAt}
                    nowMs={now.getTime()}
                    allowAdminUnlock={isAdmin}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '800', color: theme.inkPrimary }} numberOfLines={1}>
                      {profile.name}
                    </Text>
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.goldText, letterSpacing: 0.4, marginTop: 1 }} numberOfLines={1}>
                      {activeMasjid.name.toUpperCase()}
                    </Text>
                    {googleUser?.email || profile.email ? (
                      <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 1 }} numberOfLines={1}>
                        {googleUser?.email || profile.email}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View
                  style={{
                    borderRadius: 14,
                    padding: 12,
                    borderWidth: 1,
                    backgroundColor: theme.isDark ? theme.dangerTint : '#FFDAD6',
                    borderColor: theme.isDark ? theme.dangerBorder : 'rgba(186, 26, 26, 0.16)',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '700',
                      lineHeight: 18,
                      color: theme.isDark ? theme.danger : '#93000A',
                    }}
                  >
                    Slide to confirm so you never sign out by accident. Your Rank, Streak, Stars, and Prayer History stay safely synced in Google cloud backup.
                  </Text>
                </View>

                {loggingOut ? (
                  <View
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: theme.danger, opacity: 0.78 },
                    ]}
                  >
                    <Text style={styles.primaryBtnText}>Signing Out...</Text>
                  </View>
                ) : (
                  <SlideToConfirm
                    label="SLIDE TO LOG OUT >>>"
                    bgColor={theme.dangerTint}
                    borderColor={theme.dangerBorder}
                    knobColor={theme.danger}
                    textColor={theme.isDark ? theme.danger : '#93000A'}
                    soundVariant="unmark"
                    soundEnabled
                    onConfirm={async () => {
                      if (loggingOut) return;
                      setLoggingOut(true);
                      try {
                        await logoutAccount();
                        handleCloseAll();
                      } finally {
                        setLoggingOut(false);
                      }
                    }}
                  />
                )}

                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    getRowGlassStyle(theme, 'white'),
                    { borderWidth: 1 },
                  ]}
                  disabled={loggingOut}
                  onPress={handleCloseAll}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.primaryBtnText, { color: theme.inkPrimary }]}>
                    Cancel, Keep Me Logged In
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {currentModal === 'delete' && (
              <View style={{ gap: 14 }}>
                {deleteStep === 'confirm' ? (
                  <>
                    <View
                      style={[
                        {
                          borderWidth: 1,
                          borderRadius: 14,
                          padding: 13,
                          gap: 6,
                        },
                        getRowGlassStyle(theme, 'danger'),
                      ]}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '800', color: theme.danger }}>
                        {isGuest
                          ? 'Clear All Local Guest Data?'
                          : 'Permanent Account Deletion'}
                      </Text>
                      <Text style={[styles.desc, { color: theme.danger }]}>
                        {isGuest
                          ? 'If you delete your Guest data, all prayers, streaks, points, and Tasbih counts on this device will be permanently erased and cannot be recovered.'
                          : 'If you delete your account, all your prayers, streaks, points, badges, Masjid proofs, and chat history will be permanently erased. Even if you sign in again later with the exact same Gmail account, none of your deleted progress will come back — you will start from zero.'}
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity
                        style={[
                          styles.primaryBtn,
                          getRowGlassStyle(theme, 'white'),
                          { flex: 1, borderWidth: 1 },
                        ]}
                        onPress={handleDeleteCancelToHome}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.primaryBtnText, { color: theme.text }]}>No</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.primaryBtn,
                          {
                            flex: 1,
                            overflow: 'hidden',
                            borderWidth: 1,
                            borderColor: 'rgba(255, 255, 255, 0.42)',
                          },
                        ]}
                        onPress={() => setDeleteStep('slide')}
                        activeOpacity={0.85}
                      >
                        <LinearGradient
                          pointerEvents="none"
                          colors={['rgba(220, 38, 38, 0.94)', 'rgba(180, 35, 24, 0.94)']}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={StyleSheet.absoluteFill}
                        />
                        <LinearGradient
                          pointerEvents="none"
                          colors={['rgba(255, 255, 255, 0.25)', 'rgba(255, 255, 255, 0)']}
                          locations={[0, 0.42]}
                          start={{ x: 0.5, y: 0 }}
                          end={{ x: 0.5, y: 1 }}
                          style={StyleSheet.absoluteFill}
                        />
                        <Text style={styles.primaryBtnText}>Yes</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={[styles.desc, { color: theme.danger }]}>
                      {isGuest
                        ? 'Slide right to permanently clear your Guest progress, or tap No to return to Home.'
                        : 'Slide right to permanently erase your account and all history. This cannot be undone.'}
                    </Text>

                    {deletingAccount ? (
                      <View
                        style={[
                          styles.primaryBtn,
                          { backgroundColor: theme.danger, opacity: 0.75 },
                        ]}
                      >
                        <Text style={styles.primaryBtnText}>Deleting All Data...</Text>
                      </View>
                    ) : (
                      <SlideToConfirm
                        label={isGuest ? 'Slide · Clear Guest Data' : 'Slide · Delete Account'}
                        bgColor={theme.isDark ? theme.dangerLight : 'rgba(255, 196, 191, 0.59)'}
                        borderColor={theme.isDark ? theme.dangerBorder : '#FFFFFF'}
                        knobColor="#DC2626"
                        textColor={theme.danger}
                        soundVariant="unmark"
                        soundEnabled
                        onConfirm={async () => {
                          if (deletingAccount) return;
                          setDeletingAccount(true);
                          try {
                            await resetAccount();
                            handleCloseAll();
                            Alert.alert(
                              isGuest ? 'Guest Data Cleared' : 'Account Deleted',
                              isGuest
                                ? 'Your local Guest data has been permanently cleared.'
                                : 'Your NoorFlow data and history have been permanently deleted. Signing back in with this Gmail starts completely fresh.'
                            );
                          } finally {
                            setDeletingAccount(false);
                          }
                        }}
                      />
                    )}

                    <TouchableOpacity
                      style={[
                        styles.primaryBtn,
                        getRowGlassStyle(theme, 'white'),
                        { borderWidth: 1 },
                      ]}
                      disabled={deletingAccount}
                      onPress={handleDeleteCancelToHome}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.primaryBtnText, { color: theme.text }]}>
                        No · Back to Home
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            )}
    </FloatingGlassModal>
  );
};

const styles = StyleSheet.create({
  desc: { fontSize: 13, fontWeight: '700', lineHeight: 19 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  blockCard: { padding: 13, borderRadius: 14, borderWidth: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700' },
  chipBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 46, borderRadius: 14, gap: 8 },
  emeraldGlassBtn: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.26,
    shadowRadius: 16,
  },
  primaryBtnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  input: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 14 },
  smallInput: { flex: 1, height: 38, borderRadius: 10, borderWidth: 1, paddingHorizontal: 10, fontSize: 13 },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  avatarItem: { width: '31%', padding: 10, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', gap: 6 },
  avCircle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avName: { fontSize: 11.5, fontWeight: '800', textAlign: 'center' },
  avatarSectionTitle: { fontSize: 13.5, fontWeight: '800', marginBottom: 8 },
  seasonInfoCard: { borderRadius: 14, borderWidth: 1, padding: 11, marginBottom: 10 },
  lockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 26,
    backgroundColor: 'rgba(36, 25, 27, 0.38)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockTag: {
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '100%',
  },
  bottomToast: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    backgroundColor: 'rgba(58, 45, 48, 0.94)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 217, 227, 0.72)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    elevation: 12,
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  bottomToastText: {
    color: '#FFECEF',
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 18,
  },
  widgetPreview: { borderRadius: 20, padding: 20 },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  calCellEmpty: { width: '13%', height: 34 },
  calCell: { width: '13%', height: 38, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  miniPrayerBox: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
});
