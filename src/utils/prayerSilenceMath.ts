import type { Masjid, PrayerName } from '../types/noorflow';
import { PRAYER_ORDER, getPrayerSlot, timeToMinutes } from './prayerTimes';

export const SILENCE_BEFORE_JAMAAT_MINUTES = 3;
export const SILENCE_AFTER_JAMAAT_MINUTES = 15;
const DAY_MINUTES = 24 * 60;
const MAX_SILENCE_WINDOW_MINUTES = 150;

export interface PrayerSilenceWindow {
  prayer: PrayerName;
  azaan: string;
  jamaat: string;
  startMinutes: number;
  endMinutes: number;
}

/**
 * Computes the [Jamaat - 3 min, Jamaat + 15 min) (~18 min total) auto-silence windows
 * for all 5 daily prayers of the selected masjid, substituting Jummah timings on Fridays.
 */
export function getPrayerSilenceWindows(
  masjid: Masjid,
  date: Date = new Date()
): PrayerSilenceWindow[] {
  return PRAYER_ORDER.map((prayer) => {
    const slot = getPrayerSlot(masjid, prayer, date);
    const jamaatMinutes = timeToMinutes(slot.jamaat);
    const startMinutes = (jamaatMinutes - SILENCE_BEFORE_JAMAAT_MINUTES + DAY_MINUTES) % DAY_MINUTES;
    const endMinutes = (jamaatMinutes + SILENCE_AFTER_JAMAAT_MINUTES) % DAY_MINUTES;
    return {
      prayer,
      azaan: slot.azaan,
      jamaat: slot.jamaat,
      startMinutes,
      endMinutes,
    };
  });
}

export function isMinuteInsidePrayerWindow(
  nowMinutes: number,
  startMinutes: number,
  endMinutes: number
): boolean {
  const duration =
    endMinutes >= startMinutes
      ? endMinutes - startMinutes
      : DAY_MINUTES - startMinutes + endMinutes;
  if (duration <= 0 || duration > MAX_SILENCE_WINDOW_MINUTES) return false;
  if (endMinutes >= startMinutes) {
    return nowMinutes >= startMinutes && nowMinutes < endMinutes;
  }
  return nowMinutes >= startMinutes || nowMinutes < endMinutes;
}

/**
 * Returns the active PrayerSilenceWindow if `date` currently falls inside
 * [Jamaat - 3 min, Jamaat + 15 min) for any prayer today, or null otherwise.
 */
export function getActivePrayerSilenceWindow(
  masjid: Masjid,
  date: Date = new Date()
): PrayerSilenceWindow | null {
  const nowMinutes = date.getHours() * 60 + date.getMinutes();
  const windows = getPrayerSilenceWindows(masjid, date);
  for (const w of windows) {
    if (isMinuteInsidePrayerWindow(nowMinutes, w.startMinutes, w.endMinutes)) {
      return w;
    }
  }
  return null;
}

export function serializePrayerSilenceTimings(masjid: Masjid): string {
  return JSON.stringify({
    fajr: masjid.timings.fajr,
    dhuhr: masjid.timings.dhuhr,
    asr: masjid.timings.asr,
    maghrib: masjid.timings.maghrib,
    isha: masjid.timings.isha,
    jummah: {
      azaan: masjid.jummahAzaan,
      jamaat: masjid.jummahJamaat,
    },
  });
}
