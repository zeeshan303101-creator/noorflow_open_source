import type {
  BanRecord,
  ModerationStatus,
  UserModerationState,
  UserProfile,
} from '../types/noorflow';

// The public client does not include the administrator's identity or contact details.
export const ADMIN_EMAIL = '';
export const ADMIN_WHATSAPP_LOCAL = '';
export const ADMIN_WHATSAPP_E164 = '';
export const ADMIN_WHATSAPP_SECONDARY_LOCAL = '';
export const ADMIN_WHATSAPP_SECONDARY_E164 = '';
export const ADMIN_WHATSAPP_CONTACTS: ReadonlyArray<{ local: string; e164: string; label: string }> = [];

export const DEFAULT_BLOCKED_WORDS: readonly string[] = [
  // English abusive & explicit terms
  'fuck',
  'fucking',
  'fucker',
  'motherfucker',
  'shit',
  'bullshit',
  'bitch',
  'bitches',
  'asshole',
  'bastard',
  'dick',
  'pussy',
  'slut',
  'whore',
  'cunt',
  'retard',
  'faggot',
  'idiot',
  'moron',
  // Hindi / Hinglish / Urdu abusive terms (Romanized & Devanagari)
  'madarchod',
  'mc',
  'behenchod',
  'bhenchod',
  'bc',
  'chutiya',
  'chutiye',
  'chut',
  'bhosdike',
  'bhosdiwale',
  'bsdk',
  'harami',
  'haramkhor',
  'kutta',
  'kutte',
  'kamina',
  'kamine',
  'kameena',
  'gandu',
  'gaandu',
  'lund',
  'lauda',
  'loda',
  'randi',
  'raand',
  'saala',
  'sala',
  'suar',
  'tatti',
  'jhatu',
  'jhaatu',
  'ullu',
  'chodu',
  'chod',
  'maa ki chut',
  'behen ke lode',
  'terimaa',
  'मादरचोद',
  'बहनचोद',
  'चूतिया',
  'भोसड़ी',
  'हरामी',
  'कमीना',
  'गांडू',
  'रंडी',
];

export const SAFE_ISLAMIC_WHITELIST: readonly string[] = [
  'assalam',
  'assalamu',
  'alaikum',
  'salam',
  'masjid',
  'subhanallah',
  'alhamdulillah',
  'allahuakbar',
  'astaghfirullah',
  'bismillah',
  'inshallah',
  'mashallah',
  'jazakallah',
  'namaz',
  'salat',
  'salah',
  'jamaat',
  'qaza',
  'tasbih',
  'dhikr',
  'quran',
  'dua',
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
  'jummah',
  'class',
  'pass',
  'passed',
  'assist',
  'salamah',
];

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  '$': 's',
  '!': 'i',
};

export function normalizeModerationEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function isAdminUser(_email?: string | null, _isGuest?: boolean): boolean {
  return false;
}

function normalizeToken(raw: string): string {
  let out = '';
  for (const ch of raw.toLowerCase()) {
    out += LEET_MAP[ch] ?? ch;
  }
  return out;
}

function collapseRepeats(token: string): string {
  return token.replace(/(.)\1{2,}/g, '$1$1').replace(/(.)\1+/g, '$1');
}

function tokenizeForFilter(text: string): string[] {
  const cleaned = text.toLowerCase().replace(/[.*_\-~/\\|]+/g, '');
  const splitWords = text
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097f@!$]+/i)
    .filter(Boolean)
    .map(normalizeToken);

  const joined = normalizeToken(cleaned);
  const tokens = new Set<string>(splitWords);
  for (const w of splitWords) {
    tokens.add(collapseRepeats(w));
  }
  // Also include obfuscated single-char tricks like "f u c k", "f.u.c.k", or "m*c"
  const singleCharRuns = text
    .toLowerCase()
    .match(/(?:^|\s)([a-z@!$013457](?:[.*_\-~/\\|\s]+[a-z@!$013457]){1,})(?=\s|$|[.,!?])/gi);
  if (singleCharRuns) {
    for (const run of singleCharRuns) {
      const compact = normalizeToken(run.replace(/[.*_\-~/\\|\s]+/g, ''));
      tokens.add(compact);
      tokens.add(collapseRepeats(compact));
    }
  }
  // Add stripped punctuation token for single-word tricks like "f.u.c.k"
  if (splitWords.length <= 4 && joined.length <= 24) {
    tokens.add(joined);
    tokens.add(collapseRepeats(joined));
  }
  return Array.from(tokens);
}

export interface ProfanityCheckResult {
  flagged: boolean;
  matchedWord: string | null;
  reason: string | null;
}

export function filterAbusiveMessage(
  text: string,
  customBlockedWords: readonly string[] = []
): ProfanityCheckResult {
  const trimmed = (text || '').trim();
  if (!trimmed) {
    return { flagged: false, matchedWord: null, reason: null };
  }

  const normalizedCustom = customBlockedWords
    .map((w) => w.trim().toLowerCase())
    .filter((w) => w.length >= 2);

  const dictionary = Array.from(new Set([...DEFAULT_BLOCKED_WORDS, ...normalizedCustom]));
  const lowerFull = normalizeToken(trimmed);
  const tokens = tokenizeForFilter(trimmed).filter(
    (t) => !SAFE_ISLAMIC_WHITELIST.includes(t)
  );

  for (const badRaw of dictionary) {
    const bad = normalizeToken(badRaw.trim());
    if (!bad) continue;
    if (bad.includes(' ')) {
      if (lowerFull.includes(bad)) {
        return {
          flagged: true,
          matchedWord: badRaw,
          reason: 'Abusive or inappropriate language is not allowed in NoorFlow Community Chat.',
        };
      }
      continue;
    }

    const collapsedBad = collapseRepeats(bad);
    if (tokens.includes(bad) || (bad.length >= 4 && tokens.includes(collapsedBad))) {
      return {
        flagged: true,
        matchedWord: badRaw,
        reason: 'Abusive or inappropriate language is not allowed in NoorFlow Community Chat.',
      };
    }
  }

  return { flagged: false, matchedWord: null, reason: null };
}

export interface EffectiveModerationState {
  status: ModerationStatus;
  reason: string;
  until: number | null;
  warningCount: number;
  lastWarning: string | null;
  lastWarningAt: number | null;
  isBlockedFromApp: boolean;
  isMutedInChat: boolean;
}

export function getEffectiveModerationStatus(
  profile?: Partial<UserProfile> | null,
  banRecord?: BanRecord | null,
  nowMs = Date.now()
): EffectiveModerationState {
  const mod: Partial<UserModerationState> = profile?.moderation || {};
  const warningCount = mod.warningCount ?? 0;
  const lastWarning = mod.lastWarning ?? null;
  const lastWarningAt = mod.lastWarningAt ?? null;

  // 1. Highest priority: active BanRecord (covers deleted profiles too)
  if (banRecord?.status === 'banned') {
    return {
      status: 'banned',
      reason:
        banRecord.reason ||
        'Your account was permanently blocked by the Admin for violating community guidelines.',
      until: null,
      warningCount,
      lastWarning,
      lastWarningAt,
      isBlockedFromApp: true,
      isMutedInChat: true,
    };
  }

  if (banRecord?.status === 'suspended') {
    if (!banRecord.until || banRecord.until > nowMs) {
      return {
        status: 'suspended',
        reason:
          banRecord.reason ||
          'Your account is temporarily suspended by the Admin.',
        until: banRecord.until ?? null,
        warningCount,
        lastWarning,
        lastWarningAt,
        isBlockedFromApp: true,
        isMutedInChat: true,
      };
    }
  }

  // 2. Profile moderation state
  if (mod.status === 'banned') {
    return {
      status: 'banned',
      reason:
        mod.reason ||
        'Your account was permanently blocked by the Admin for violating community guidelines.',
      until: null,
      warningCount,
      lastWarning,
      lastWarningAt,
      isBlockedFromApp: true,
      isMutedInChat: true,
    };
  }

  if (mod.status === 'suspended' && (!mod.until || mod.until > nowMs)) {
    return {
      status: 'suspended',
      reason: mod.reason || 'Your account is temporarily suspended by the Admin.',
      until: mod.until ?? null,
      warningCount,
      lastWarning,
      lastWarningAt,
      isBlockedFromApp: true,
      isMutedInChat: true,
    };
  }

  if (mod.status === 'muted' && (!mod.until || mod.until > nowMs)) {
    return {
      status: 'muted',
      reason: mod.reason || 'You have been muted in Community Chat by the Admin.',
      until: mod.until ?? null,
      warningCount,
      lastWarning,
      lastWarningAt,
      isBlockedFromApp: false,
      isMutedInChat: true,
    };
  }

  return {
    status: 'active',
    reason: '',
    until: null,
    warningCount,
    lastWarning,
    lastWarningAt,
    isBlockedFromApp: false,
    isMutedInChat: false,
  };
}

export function formatModerationRemaining(until: number | null, nowMs = Date.now()): string {
  if (!until) return 'Indefinite';
  const diff = Math.max(0, until - nowMs);
  if (diff <= 0) return 'Expiring shortly';
  const totalMins = Math.ceil(diff / 60_000);
  const days = Math.floor(totalMins / (24 * 60));
  const hours = Math.floor((totalMins % (24 * 60)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

export function buildAdminWhatsAppMessage(info: {
  name?: string;
  email?: string | null;
  uid?: string;
  status?: string;
  reason?: string;
}): string {
  const who = [
    info.name ? `Name: ${info.name}` : '',
    info.email ? `Email: ${info.email}` : '',
    info.uid ? `ID: ${info.uid}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const actionLabel =
    info.status === 'banned'
      ? 'permanently block'
      : info.status === 'muted'
        ? 'chat se mute'
        : 'suspend';
  return `Assalamu Alaikum Admin, mere NoorFlow account ko ${actionLabel} kyun kiya gaya hai?${
    who ? `\nAccount: ${who}` : ''
  }${info.reason ? `\nReason shown: ${info.reason}` : ''}\nPlease check karke batayein.`;
}

export function buildAdminWhatsAppUrl(
  info: {
    name?: string;
    email?: string | null;
    uid?: string;
    status?: string;
    reason?: string;
  },
  targetE164: string = ADMIN_WHATSAPP_E164
): string {
  const body = buildAdminWhatsAppMessage(info);
  return `https://wa.me/${targetE164}?text=${encodeURIComponent(body)}`;
}

export function buildAdminWhatsAppAppUri(
  info: {
    name?: string;
    email?: string | null;
    uid?: string;
    status?: string;
    reason?: string;
  },
  targetE164: string = ADMIN_WHATSAPP_E164
): string {
  const body = buildAdminWhatsAppMessage(info);
  return `whatsapp://send?phone=${targetE164}&text=${encodeURIComponent(body)}`;
}
