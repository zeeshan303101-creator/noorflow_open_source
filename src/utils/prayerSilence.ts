import { NativeModules, Platform } from 'react-native';
import type { Masjid } from '../types/noorflow';
import {
  getActivePrayerSilenceWindow,
  serializePrayerSilenceTimings,
  type PrayerSilenceWindow,
} from './prayerSilenceMath';

export {
  SILENCE_BEFORE_JAMAAT_MINUTES,
  SILENCE_AFTER_JAMAAT_MINUTES,
  getActivePrayerSilenceWindow,
  getPrayerSilenceWindows,
  isMinuteInsidePrayerWindow,
  serializePrayerSilenceTimings,
  type PrayerSilenceWindow,
} from './prayerSilenceMath';

interface PrayerSilenceStatus {
  hasDndAccess: boolean;
  canScheduleExactAlarms?: boolean;
  enabled: boolean;
  silencedByApp: boolean;
  ringerMode: number;
}

interface NoorFlowPrayerSilenceNative {
  getStatus(): Promise<PrayerSilenceStatus>;
  openDndPolicySettings(): Promise<boolean>;
  syncSchedule(timingsJson: string | null, enabled: boolean): Promise<boolean>;
  restoreRingerNow(): Promise<boolean>;
}

const nativeModule = NativeModules.NoorFlowPrayerSilence as
  | NoorFlowPrayerSilenceNative
  | undefined;

export function isAutoPrayerSilenceSupported(): boolean {
  return Platform.OS === 'android' && Boolean(nativeModule);
}

export async function getPrayerSilenceStatus(): Promise<PrayerSilenceStatus> {
  if (!isAutoPrayerSilenceSupported() || !nativeModule) {
    return {
      hasDndAccess: false,
      enabled: false,
      silencedByApp: false,
      ringerMode: 2,
    };
  }
  try {
    return await nativeModule.getStatus();
  } catch {
    return {
      hasDndAccess: false,
      enabled: false,
      silencedByApp: false,
      ringerMode: 2,
    };
  }
}

export async function openDndPolicySettings(): Promise<boolean> {
  if (!isAutoPrayerSilenceSupported() || !nativeModule) return false;
  try {
    return await nativeModule.openDndPolicySettings();
  } catch {
    return false;
  }
}

export async function syncAutoPrayerSilence(
  masjid: Masjid,
  enabled: boolean
): Promise<boolean> {
  if (!isAutoPrayerSilenceSupported() || !nativeModule) return false;
  try {
    const payload = serializePrayerSilenceTimings(masjid);
    return await nativeModule.syncSchedule(payload, enabled);
  } catch {
    return false;
  }
}

export async function restoreRingerNow(): Promise<boolean> {
  if (!isAutoPrayerSilenceSupported() || !nativeModule) return false;
  try {
    return await nativeModule.restoreRingerNow();
  } catch {
    return false;
  }
}
