import type { DailyPrayerLog, PrayerName, UserProfile } from '../types/noorflow';

export interface AuthUserIdentity {
  uid: string;
  email?: string | null;
  displayName?: string | null;
}

export interface GoogleSignInResolution {
  restored: boolean;
  mergedFromGuest: boolean;
  hasOnboarded: boolean;
  profile: UserProfile;
}

const PRAYERS: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

function mergeDayLogs(
  cloudLog: DailyPrayerLog | undefined,
  guestLog: DailyPrayerLog | undefined,
  dateKey: string
): DailyPrayerLog {
  const mergedPrayers: DailyPrayerLog['prayers'] = { ...(cloudLog?.prayers || {}) };
  for (const p of PRAYERS) {
    const cloudSt = mergedPrayers[p];
    const guestSt = guestLog?.prayers?.[p];
    if ((!cloudSt || cloudSt === 'pending') && guestSt && guestSt !== 'pending') {
      mergedPrayers[p] = guestSt;
    }
  }
  const mergedChallenges = Array.from(
    new Set([...(cloudLog?.completedChallenges || []), ...(guestLog?.completedChallenges || [])])
  );
  return {
    date: dateKey,
    prayers: mergedPrayers,
    ...(typeof cloudLog?.tasbihFullToday === 'number' || typeof guestLog?.tasbihFullToday === 'number'
      ? {
          tasbihFullToday:
            (cloudLog?.tasbihFullToday ?? 0) + (guestLog?.tasbihFullToday ?? 0),
        }
      : {}),
    ...(typeof cloudLog?.dhikrToday === 'number' || typeof guestLog?.dhikrToday === 'number'
      ? { dhikrToday: (cloudLog?.dhikrToday ?? 0) + (guestLog?.dhikrToday ?? 0) }
      : {}),
    fridaySurahCompleted: Boolean(cloudLog?.fridaySurahCompleted || guestLog?.fridaySurahCompleted),
    ...(cloudLog?.fridaySurahName || guestLog?.fridaySurahName
      ? { fridaySurahName: cloudLog?.fridaySurahName || guestLog?.fridaySurahName }
      : {}),
    ...(mergedChallenges.length > 0 ? { completedChallenges: mergedChallenges } : {}),
  };
}

/** Resolves post-Google Sign-In state, restoring cloud history or priming a clean onboarding profile. */
export function resolveProfileAfterGoogleSignIn(
  authUser: AuthUserIdentity,
  existingCloudUser: UserProfile | null,
  createStarterProfile: (id: string) => UserProfile,
  nowMs = Date.now(),
  guestProfile?: UserProfile | null
): GoogleSignInResolution {
  const email = authUser.email?.trim() || undefined;
  const displayName = authUser.displayName?.trim() || '';

  // Case 1: Upgrading from active local Guest session
  if (guestProfile) {
    if (existingCloudUser && existingCloudUser.name?.trim()) {
      const allKeys = new Set([
        ...Object.keys(existingCloudUser.logs || {}),
        ...Object.keys(guestProfile.logs || {}),
      ]);
      const mergedLogs: Record<string, DailyPrayerLog> = {};
      for (const k of allKeys) {
        mergedLogs[k] = mergeDayLogs(existingCloudUser.logs?.[k], guestProfile.logs?.[k], k);
      }

      const mergedPlanner: Record<string, string[]> = { ...(existingCloudUser.planner || {}) };
      for (const [k, items] of Object.entries(guestProfile.planner || {})) {
        mergedPlanner[k] = Array.from(new Set([...(mergedPlanner[k] || []), ...items]));
      }

      const mergedReflections = { ...(existingCloudUser.reflections || {}) };
      for (const [k, ref] of Object.entries(guestProfile.reflections || {})) {
        const cur = mergedReflections[k];
        if (!cur || ref.updatedAt > cur.updatedAt) {
          mergedReflections[k] = ref;
        }
      }

      const proofMap = new Map(
        (existingCloudUser.masjidProofs || []).map((p) => [p.id, p] as const)
      );
      for (const gp of guestProfile.masjidProofs || []) {
        if (!proofMap.has(gp.id)) proofMap.set(gp.id, gp);
      }
      const mergedProofs = Array.from(proofMap.values())
        .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
        .slice(0, 10);

      const guestExtraDhikr = guestProfile.tasbih?.allTimeDhikr ?? 0;
      const guestExtraFull = guestProfile.tasbih?.allTimeTasbihFull ?? 0;
      const cloudTasbih = existingCloudUser.tasbih;

      return {
        restored: true,
        mergedFromGuest: true,
        hasOnboarded: true,
        profile: {
          ...existingCloudUser,
          id: authUser.uid,
          email: email || existingCloudUser.email,
          isGuest: false,
          online: true,
          lastActiveAt: nowMs,
          logs: mergedLogs,
          planner: mergedPlanner,
          reflections: mergedReflections,
          ...(mergedProofs.length > 0 ? { masjidProofs: mergedProofs } : {}),
          tasbih: {
            ...cloudTasbih,
            allTimeDhikr: (cloudTasbih?.allTimeDhikr ?? 0) + guestExtraDhikr,
            allTimeTasbihFull: (cloudTasbih?.allTimeTasbihFull ?? 0) + guestExtraFull,
          },
        },
      };
    }

    // Brand-new cloud account promoted seamlessly from Guest profile (keeps 100% of Guest progress)
    const guestName = guestProfile.name?.trim();
    const resolvedName =
      guestName && guestName !== 'Guest' ? guestName : displayName || guestName || 'User';

    return {
      restored: false,
      mergedFromGuest: true,
      hasOnboarded: true,
      profile: {
        ...guestProfile,
        id: authUser.uid,
        name: resolvedName,
        email,
        isGuest: false,
        online: true,
        lastActiveAt: nowMs,
      },
    };
  }

  // Case 2: Returning Google user after reinstall / logout
  if (existingCloudUser && existingCloudUser.name?.trim()) {
    return {
      restored: true,
      mergedFromGuest: false,
      hasOnboarded: true,
      profile: {
        ...existingCloudUser,
        id: authUser.uid,
        email: email || existingCloudUser.email,
        isGuest: false,
        online: true,
        lastActiveAt: nowMs,
      },
    };
  }

  // Case 3: Brand-new Google sign-in (or after Delete Account) -> crisp blank profile setup
  const starter = createStarterProfile(authUser.uid);
  return {
    restored: false,
    mergedFromGuest: false,
    hasOnboarded: false,
    profile: {
      ...starter,
      id: authUser.uid,
      name: '',
      email,
      isGuest: false,
      online: true,
      lastActiveAt: nowMs,
    },
  };
}
