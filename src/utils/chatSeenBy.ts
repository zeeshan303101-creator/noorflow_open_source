import type { ChatMessage, UserProfile } from '../types/noorflow';

export interface MessageSeenEntry {
  member: UserProfile;
  seenAt: number;
}

export interface MessageSeenSummary {
  seenMembers: MessageSeenEntry[];
  unseenMembers: UserProfile[];
  totalRecipients: number;
}

/**
 * Returns IDs of messages sent by other users that the current viewer has not
 * yet marked as seen. Only non-empty message IDs are included.
 */
export function getUnseenIncomingChatIds(
  chats: ChatMessage[],
  viewerId: string
): string[] {
  if (!viewerId) return [];
  const ids: string[] = [];
  for (const msg of chats) {
    if (!msg.id || msg.senderId === viewerId) continue;
    const existing = msg.seenBy?.[viewerId];
    if (typeof existing === 'number' && existing > 0) continue;
    ids.push(msg.id);
  }
  return ids;
}

/**
 * Optimistically records viewerId -> seenAt inside seenBy for the given message IDs
 * without overwriting an earlier existing seen timestamp.
 */
export function markMessagesSeenLocally(
  chats: ChatMessage[],
  messageIds: string[],
  viewerId: string,
  seenAt = Date.now()
): ChatMessage[] {
  if (!viewerId || messageIds.length === 0) return chats;
  const targetSet = new Set(messageIds);
  let changed = false;
  const next = chats.map((msg) => {
    if (!targetSet.has(msg.id) || msg.senderId === viewerId) return msg;
    const prevSeen = msg.seenBy?.[viewerId];
    if (typeof prevSeen === 'number' && prevSeen > 0) return msg;
    changed = true;
    return {
      ...msg,
      seenBy: {
        ...(msg.seenBy ?? {}),
        [viewerId]: seenAt,
      },
    };
  });
  return changed ? next : chats;
}

/**
 * Computes which real community members have viewed or not yet viewed a given
 * chat message, excluding the sender (and any guest/anonymous placeholder entries).
 */
export function getMessageSeenSummary(
  msg: ChatMessage,
  community: UserProfile[],
  viewerId: string
): MessageSeenSummary {
  const seenMap = msg.seenBy ?? {};
  const seenMembers: MessageSeenEntry[] = [];
  const unseenMembers: UserProfile[] = [];
  const handledIds = new Set<string>();

  for (const member of community) {
    if (!member.id || handledIds.has(member.id)) continue;
    if (member.id === msg.senderId || member.id === viewerId) continue;
    if (member.isGuest) continue;
    handledIds.add(member.id);

    const seenAt = seenMap[member.id];
    if (typeof seenAt === 'number' && seenAt > 0) {
      seenMembers.push({ member, seenAt });
    } else {
      unseenMembers.push(member);
    }
  }

  seenMembers.sort((a, b) => {
    if (b.seenAt !== a.seenAt) return b.seenAt - a.seenAt;
    return (a.member.name || '').localeCompare(b.member.name || '');
  });
  unseenMembers.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  return {
    seenMembers,
    unseenMembers,
    totalRecipients: seenMembers.length + unseenMembers.length,
  };
}

/**
 * Formats a read-receipt timestamp cleanly (e.g. "Today, 4:05 PM", "Yesterday, 9:12 PM").
 */
export function formatSeenTimestamp(ts: number, nowMs = Date.now()): string {
  if (!ts || !Number.isFinite(ts)) return '';
  const d = new Date(ts);
  const now = new Date(nowMs);
  const startOfDay = (x: Date) =>
    new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);

  let hours = d.getHours();
  const mins = d.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const timeStr = `${hours}:${mins} ${ampm}`;

  if (dayDiff === 0) return `Today, ${timeStr}`;
  if (dayDiff === 1) return `Yesterday, ${timeStr}`;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${timeStr}`;
}
