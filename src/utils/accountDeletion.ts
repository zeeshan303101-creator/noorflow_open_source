export interface UserDocIdentityRow {
  docId: string;
  dataId?: string;
  email?: string | null;
}

/**
 * Resolves every Firestore `nf_app_users` doc ID and historical UID associated with
 * a user's UID(s) or email so Delete Account leaves zero remnants or duplicate-email ghosts.
 */
export function findAccountUserDocIdsToDelete(
  rows: UserDocIdentityRow[],
  targetUids: Array<string | null | undefined>,
  targetEmail?: string | null
): { userDocIdsToDelete: string[]; allOwnedUids: Set<string> } {
  const seedUids = new Set<string>();
  for (const uid of targetUids) {
    if (uid && uid !== 'znshami' && !uid.startsWith('guest-')) {
      seedUids.add(uid);
    }
  }
  const normalizedEmail = (targetEmail || '').trim().toLowerCase();

  const userDocIds = new Set<string>(seedUids);
  const ownedUids = new Set<string>(seedUids);

  for (const row of rows) {
    const rowEmail = (row.email || '').trim().toLowerCase();
    const matchesUid =
      seedUids.has(row.docId) || (Boolean(row.dataId) && seedUids.has(row.dataId!));
    const matchesEmail = Boolean(normalizedEmail) && rowEmail === normalizedEmail;

    if (matchesUid || matchesEmail) {
      if (row.docId) userDocIds.add(row.docId);
      if (row.docId) ownedUids.add(row.docId);
      if (row.dataId) ownedUids.add(row.dataId);
    }
  }

  return {
    userDocIdsToDelete: Array.from(userDocIds),
    allOwnedUids: ownedUids,
  };
}
