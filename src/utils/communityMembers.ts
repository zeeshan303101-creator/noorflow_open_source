import type { UserProfile } from '../types/noorflow';

export const PRESENCE_TTL_MS = 65_000;

export function isMemberTrulyOnline(
  u: Pick<UserProfile, 'id' | 'online' | 'lastActiveAt'>,
  myUid: string,
  nowMs = Date.now()
): boolean {
  if (u.id === myUid) return true;
  return Boolean(u.online) && nowMs - (u.lastActiveAt ?? 0) <= PRESENCE_TTL_MS;
}

function memberFreshnessScore(u: UserProfile): number {
  return u.lastActiveAt ?? u.createdAt ?? 0;
}

function isPlaceholderProfile(u: UserProfile, activeUid: string): boolean {
  if (!u || !u.id) return true;
  const trimmedName = (u.name || '').trim();
  if (!trimmedName) return true;
  const flaggedDeleted = Boolean((u as UserProfile & { deleted?: boolean }).deleted);
  if (flaggedDeleted) return true;
  if (u.isGuest && u.id !== activeUid) return true;
  if (u.id === 'znshami' && u.id !== activeUid) return true;
  if (trimmedName === 'znshami' && !u.email && u.id !== activeUid) return true;
  return false;
}

/**
 * Returns deduplicated, non-placeholder real registered community members
 * with live presence evaluated at `nowMs`.
 */
export function sanitizeRealCommunity(
  remoteUsers: UserProfile[],
  currentProfile: UserProfile,
  hasOnboarded: boolean,
  nowMs = Date.now()
): UserProfile[] {
  const byId = new Map<string, UserProfile>();

  for (const u of remoteUsers) {
    if (isPlaceholderProfile(u, currentProfile.id)) continue;
    byId.set(u.id, {
      ...u,
      online: isMemberTrulyOnline(u, currentProfile.id, nowMs),
    });
  }

  if (hasOnboarded && currentProfile.id && !isPlaceholderProfile(currentProfile, currentProfile.id)) {
    byId.set(currentProfile.id, {
      ...currentProfile,
      online: true,
    });
  }

  // Deduplicate users sharing the same verified email (keep active profile or latest active doc)
  const byEmail = new Map<string, UserProfile>();
  const noEmailUsers: UserProfile[] = [];

  for (const member of byId.values()) {
    const emailKey = (member.email || '').trim().toLowerCase();
    if (!emailKey) {
      noEmailUsers.push(member);
      continue;
    }
    const existing = byEmail.get(emailKey);
    if (!existing) {
      byEmail.set(emailKey, member);
      continue;
    }
    if (member.id === currentProfile.id) {
      byEmail.set(emailKey, member);
    } else if (
      existing.id !== currentProfile.id &&
      memberFreshnessScore(member) > memberFreshnessScore(existing)
    ) {
      byEmail.set(emailKey, member);
    }
  }

  return [...byEmail.values(), ...noEmailUsers];
}

/**
 * Counts real members who are currently online using the shared presence TTL.
 */
export function countOnlineMembers(
  members: UserProfile[],
  myUid: string,
  nowMs = Date.now()
): number {
  return members.filter((u) => isMemberTrulyOnline(u, myUid, nowMs)).length;
}
