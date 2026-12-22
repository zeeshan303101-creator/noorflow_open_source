import type { MasjidProofPhoto } from '../types/noorflow';
import { getWeekBounds, toDateKey } from './prayerTimes';

export const WEEKLY_PROOF_TARGET = 3;
export const MONTHLY_PROOF_TARGET = 7;

export type ProofPeriod = 'weekly' | 'monthly';

export function getRequiredProofCount(period: ProofPeriod): number {
  return period === 'weekly' ? WEEKLY_PROOF_TARGET : MONTHLY_PROOF_TARGET;
}

/**
 * Returns a member's uploaded timing-board proof photos belonging to the active
 * weekly (Sun-Sat) or monthly (YYYY-MM) period, sorted newest-first.
 */
export function filterProofsForPeriod(
  proofs: MasjidProofPhoto[] | undefined,
  period: ProofPeriod,
  now: Date = new Date()
): MasjidProofPhoto[] {
  if (!proofs || proofs.length === 0) return [];
  const weekBounds = getWeekBounds(now);
  const monthPrefix = toDateKey(now).slice(0, 7);

  return proofs
    .filter((p) => {
      if (!p || !p.imageDataUrl || !p.dateKey) return false;
      if (period === 'weekly') {
        return p.dateKey >= weekBounds.startKey && p.dateKey <= weekBounds.endKey;
      }
      return p.dateKey.startsWith(monthPrefix);
    })
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

/**
 * Keeps only proofs in the current month or current week (handles month boundaries cleanly)
 * and caps the total stored array to stay well below Firestore's 1 MiB document limit.
 */
export function pruneOldAndCapProofs(
  proofs: MasjidProofPhoto[],
  now: Date = new Date(),
  maxCount = 10
): MasjidProofPhoto[] {
  const weekBounds = getWeekBounds(now);
  const monthPrefix = toDateKey(now).slice(0, 7);

  return [...proofs]
    .filter(
      (p) =>
        Boolean(p && p.id && p.imageDataUrl && p.dateKey) &&
        (p.dateKey.startsWith(monthPrefix) ||
          (p.dateKey >= weekBounds.startKey && p.dateKey <= weekBounds.endKey))
    )
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
    .slice(0, maxCount);
}
