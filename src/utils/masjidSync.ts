import type { AppNotification, Masjid } from '../types/noorflow';

/**
 * Merges starter masjids, remote Firestore masjids (including starter tombstones),
 * pending local edits, and optimistic local deletions into a consistent active list.
 */
export function mergeMasjidsState(params: {
  starterMasjids: Masjid[];
  remoteMasjids: Masjid[];
  pendingLocalMasjids: Map<string, Masjid>;
  deletedMasjidIds: Set<string>;
}): Masjid[] {
  const merged = new Map<string, Masjid>();
  const tombstonedIds = new Set<string>(params.deletedMasjidIds);

  for (const r of params.remoteMasjids) {
    if (r.deleted) {
      tombstonedIds.add(r.id);
    }
  }

  for (const s of params.starterMasjids) {
    if (!tombstonedIds.has(s.id)) {
      merged.set(s.id, s);
    }
  }

  for (const r of params.remoteMasjids) {
    if (r.deleted || tombstonedIds.has(r.id)) {
      merged.delete(r.id);
      continue;
    }
    merged.set(r.id, r);
  }

  params.pendingLocalMasjids.forEach((localM, id) => {
    if (!localM.deleted && !tombstonedIds.has(id)) {
      merged.set(id, localM);
    }
  });

  if (merged.size === 0 && params.starterMasjids.length > 0) {
    // Safety net: ensure at least one masjid remains available for prayer timing calculations
    merged.set(params.starterMasjids[0].id, params.starterMasjids[0]);
  }

  return Array.from(merged.values());
}

/**
 * Preserves newest community events (member joins, masjid add/edit/remove) alongside
 * chat notifications so heavy chat traffic never crowds out bell alerts.
 */
export function selectTopNotifications(items: AppNotification[], limit = 45): AppNotification[] {
  const sorted = [...items].sort((a, b) => b.createdAt - a.createdAt);
  const communityEvents = sorted.filter((n) => n.type !== 'chat').slice(0, 25);
  const seen = new Set(communityEvents.map((n) => n.id));
  const combined = [...communityEvents];

  for (const item of sorted) {
    if (combined.length >= limit) break;
    if (!seen.has(item.id)) {
      seen.add(item.id);
      combined.push(item);
    }
  }

  combined.sort((a, b) => b.createdAt - a.createdAt);
  return combined.slice(0, limit);
}
