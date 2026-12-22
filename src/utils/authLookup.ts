import type { UserProfile } from '../types/noorflow';

function isUsableProfileName(name: string | undefined | null): boolean {
  const clean = (name || '').trim().toLowerCase();
  if (!clean) return false;
  return clean !== 'guest' && clean !== 'guest explorer' && clean !== 'user';
}

function isRealCloudProfile(u: Partial<UserProfile> | null | undefined): u is UserProfile {
  if (!u || !u.id) return false;
  if (u.id === 'znshami' || u.id.startsWith('guest-') || u.isGuest) return false;
  if ((u.name || '').trim().toLowerCase() === 'znshami' && !u.email) return false;
  return isUsableProfileName(u.name);
}

/**
 * Matches an account in a user list by exact Firebase UID first, then by
 * case-insensitive email address, ignoring guest/starter placeholders.
 */
export function findMatchingUserRecord(
  users: UserProfile[],
  uid: string,
  email?: string | null
): UserProfile | null {
  if (!Array.isArray(users) || users.length === 0) return null;
  if (uid) {
    const byUid = users.find((u) => u.id === uid && isRealCloudProfile(u));
    if (byUid) return byUid;
  }
  const normEmail = (email || '').trim().toLowerCase();
  if (normEmail) {
    const byEmail = users.find(
      (u) => (u.email || '').trim().toLowerCase() === normEmail && isRealCloudProfile(u)
    );
    if (byEmail) return byEmail;
  }
  return null;
}

export interface CloudUserLookupDeps {
  ensureAuthToken: (forceRefresh: boolean) => Promise<void>;
  fetchByUid: () => Promise<UserProfile | null>;
  fetchByEmail: (email: string) => Promise<UserProfile | null>;
  fetchAllUsers: () => Promise<UserProfile[] | null>;
  delayMs?: (ms: number) => Promise<void>;
}

/**
 * Resolves an existing cloud profile by UID or email with token refresh, retry,
 * and case-insensitive fallback. Only returns null when Firestore positively
 * confirms no matching user exists; throws when lookups fail due to network/auth
 * errors so existing users are never mistakenly routed to fresh onboarding.
 */
export async function lookupCloudUserWithRetry(
  uid: string,
  email: string | null | undefined,
  deps: CloudUserLookupDeps
): Promise<UserProfile | null> {
  const rawEmail = (email || '').trim();
  const normalizedEmail = rawEmail.toLowerCase();
  const distinctEmails = Array.from(new Set([rawEmail, normalizedEmail].filter(Boolean)));
  const sleep = deps.delayMs ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));

  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) {
      await sleep(400);
    }
    await deps.ensureAuthToken(attempt > 0).catch(() => {});

    let uidConfirmedMissing = false;
    let uidError: unknown = null;
    let uidMatch: UserProfile | null = null;

    const uidPromise = deps
      .fetchByUid()
      .then((user) => {
        if (user && isRealCloudProfile(user)) {
          uidMatch = user;
        } else {
          uidConfirmedMissing = true;
        }
      })
      .catch((err) => {
        uidError = err;
      });

    let emailAnySucceeded = distinctEmails.length === 0;
    let emailError: unknown = null;
    const emailMatches: UserProfile[] = [];

    const emailPromises = distinctEmails.map((em) =>
      deps
        .fetchByEmail(em)
        .then((user) => {
          emailAnySucceeded = true;
          if (user && isRealCloudProfile(user)) {
            emailMatches.push(user);
          }
        })
        .catch((err) => {
          emailError = err;
        })
    );

    await Promise.all([uidPromise, ...emailPromises]);

    if (uidMatch) return uidMatch;
    if (emailMatches.length > 0) return emailMatches[0];

    // If UID query failed or email query might have missed mixed-case email in Firestore,
    // scan collection once to match UID or case-insensitive email accurately.
    let scanError: unknown = null;
    let scanSucceeded = false;
    try {
      const allUsers = await deps.fetchAllUsers();
      if (allUsers !== null) {
        scanSucceeded = true;
        const found = findMatchingUserRecord(allUsers, uid, rawEmail);
        if (found) return found;
      }
    } catch (err) {
      scanError = err;
    }

    // Confirmed absent only when UID lookup didn't error AND at least email+UID or full scan confirmed missing
    if (uidConfirmedMissing && (emailAnySucceeded || scanSucceeded)) {
      return null;
    }

    lastError = uidError || emailError || scanError;
  }

  if (lastError instanceof Error) {
    throw new Error(
      'Unable to verify your cloud account right now. Please check your internet connection and tap Continue with Google again.'
    );
  }
  throw new Error(
    'Cloud account check timed out. Please check your internet connection and tap Continue with Google again.'
  );
}
