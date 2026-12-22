import type { ChatMessage } from '../types/noorflow';

export const CHAT_RETENTION_DAYS = 4;
export const CHAT_TTL_MS = CHAT_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export function getChatAnchorTimestamp(
  m: Pick<ChatMessage, 'createdAt' | 'serverCreatedAt'>
): number {
  return m.serverCreatedAt ?? m.createdAt ?? 0;
}

export function computeChatExpiresAt(createdAtMs: number): number {
  return createdAtMs + CHAT_TTL_MS;
}

/**
 * Evaluates whether a public community message has reached the 15-day
 * automatic deletion threshold relative to `nowMs`.
 */
export function isChatMessageExpired(
  m: Pick<ChatMessage, 'createdAt' | 'serverCreatedAt' | 'expiresAt'>,
  nowMs = Date.now()
): boolean {
  const anchor = getChatAnchorTimestamp(m);
  const effectiveExpiry = anchor > 0 ? anchor + CHAT_TTL_MS : m.expiresAt ?? 0;
  return effectiveExpiry <= nowMs;
}

/**
 * Filters out messages past the 15-day auto-delete window.
 */
export function filterActiveChats(chats: ChatMessage[], nowMs = Date.now()): ChatMessage[] {
  return chats.filter((m) => m && !isChatMessageExpired(m, nowMs));
}
