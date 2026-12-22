import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  Firestore,
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  getAuth,
  initializeAuth,
  GoogleAuthProvider,
  signInAnonymously,
  signInWithCredential,
  signOut,
  onAuthStateChanged,
  deleteUser,
  Auth,
  User,
} from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppNotification,
  BanRecord,
  ChatMessage,
  ChatReport,
  Masjid,
  ModerationConfig,
  UserProfile,
} from '../types/noorflow';
import { normalizeModerationEmail } from '../utils/moderation';
import { selectTopNotifications } from '../utils/masjidSync';
import { isChatMessageExpired } from '../utils/chatRetention';
import { lookupCloudUserWithRetry } from '../utils/authLookup';
import { findAccountUserDocIdsToDelete } from '../utils/accountDeletion';
import { withTimeout } from '../utils/gpsHelper';

// Each installation uses its own Firebase project; never ship production defaults.
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
};
const FIRESTORE_DATABASE_ID = process.env.EXPO_PUBLIC_FIREBASE_DATABASE_ID || '(default)';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  try {
    // @ts-ignore getReactNativePersistence is provided by @firebase/auth RN bundle
    const { getReactNativePersistence } = require('firebase/auth');
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    auth = getAuth(app);
  }
  try {
    // React Native Android XHR stalls on WebChannel streaming; force long-polling for reliable real-time sync
    db = initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      FIRESTORE_DATABASE_ID
    );
  } catch {
    db = getFirestore(app, FIRESTORE_DATABASE_ID);
  }
}

export const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';

export interface FirebaseAuthUserInfo {
  uid: string;
  email: string | null;
  displayName: string | null;
  isAnonymous: boolean;
}

export async function ensureFirebaseUid(): Promise<string | null> {
  if (!auth) return null;
  if (auth.currentUser && !auth.currentUser.isAnonymous) {
    return auth.currentUser.uid;
  }
  return null;
}

export function observeFirebaseAuth(
  onUser: (user: FirebaseAuthUserInfo | null) => void
): () => void {
  if (!auth) {
    onUser(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (fbUser: User | null) => {
    if (fbUser) {
      onUser({
        uid: fbUser.uid,
        email: fbUser.isAnonymous ? null : fbUser.email ?? null,
        displayName: fbUser.isAnonymous ? null : fbUser.displayName ?? null,
        isAnonymous: fbUser.isAnonymous,
      });
    } else {
      onUser(null);
    }
  });
}

export async function signInFirebaseAnonymously(): Promise<FirebaseAuthUserInfo | null> {
  if (!auth) return null;
  if (auth.currentUser) {
    return {
      uid: auth.currentUser.uid,
      email: auth.currentUser.isAnonymous ? null : auth.currentUser.email ?? null,
      displayName: auth.currentUser.isAnonymous ? null : auth.currentUser.displayName ?? null,
      isAnonymous: auth.currentUser.isAnonymous,
    };
  }
  const res = await signInAnonymously(auth);
  return {
    uid: res.user.uid,
    email: null,
    displayName: null,
    isAnonymous: true,
  };
}

export async function signInFirebaseWithGoogleIdToken(
  idToken: string
): Promise<FirebaseAuthUserInfo> {
  if (!auth) {
    throw new Error('Firebase Auth is not initialized.');
  }
  const credential = GoogleAuthProvider.credential(idToken);
  const res = await signInWithCredential(auth, credential);
  return {
    uid: res.user.uid,
    email: res.user.email ?? null,
    displayName: res.user.displayName ?? null,
    isAnonymous: res.user.isAnonymous,
  };
}

export async function signOutFirebase(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

export async function fetchNfUserByUidOrEmail(
  uid: string,
  email?: string | null
): Promise<UserProfile | null> {
  if (!db) return null;
  const firestore = db;

  return lookupCloudUserWithRetry(uid, email, {
    ensureAuthToken: async (forceRefresh) => {
      if (auth?.currentUser) {
        await withTimeout(auth.currentUser.getIdToken(forceRefresh), 5000);
      }
    },
    fetchByUid: async () => {
      const snap = await withTimeout(getDoc(doc(firestore, 'nf_app_users', uid)), 7500);
      if (snap.exists()) {
        const data = snap.data() as Partial<UserProfile>;
        if (data && data.name) {
          return { ...data, id: data.id || uid } as UserProfile;
        }
      }
      return null;
    },
    fetchByEmail: async (em) => {
      const snap = await withTimeout(
        getDocs(query(collection(firestore, 'nf_app_users'), where('email', '==', em), limit(2))),
        7500
      );
      const list = parseUsersSnap(snap);
      return list.find((u) => Boolean(u.name)) ?? null;
    },
    fetchAllUsers: async () => {
      const snap = await withTimeout(getDocs(collection(firestore, 'nf_app_users')), 7500);
      return parseUsersSnap(snap);
    },
  });
}

function parseUsersSnap(snap: { forEach: (fn: (d: { data: () => unknown }) => void) => void }): UserProfile[] {
  const list: UserProfile[] = [];
  snap.forEach((d) => {
    try {
      const data = d.data() as Partial<UserProfile> | undefined;
      if (data && typeof data === 'object' && typeof data.name === 'string' && data.name.length > 0) {
        list.push({
          ...data,
          logs: data.logs && typeof data.logs === 'object' && !Array.isArray(data.logs) ? data.logs : {},
          masjidProofs: Array.isArray(data.masjidProofs) ? data.masjidProofs : [],
        } as UserProfile);
      }
    } catch {
      // Skip malformed user document rather than crashing snapshot listener
    }
  });
  return list;
}

function parseMasjidsSnap(snap: { forEach: (fn: (d: { data: () => unknown }) => void) => void }): Masjid[] {
  const list: Masjid[] = [];
  snap.forEach((d) => {
    try {
      const data = d.data() as Partial<Masjid> | undefined;
      if (data && typeof data === 'object' && typeof data.name === 'string' && data.timings) {
        list.push(data as Masjid);
      }
    } catch {
      // Skip malformed masjid document
    }
  });
  return list;
}

function getChatOrderTs(m: ChatMessage): number {
  return m.serverCreatedAt ?? m.createdAt ?? 0;
}

export function compareChatMessages(a: ChatMessage, b: ChatMessage): number {
  const diff = getChatOrderTs(a) - getChatOrderTs(b);
  if (diff !== 0) return diff;
  return (a.id || '').localeCompare(b.id || '');
}

function parseChatsSnap(snap: { forEach: (fn: (d: { data: () => unknown }) => void) => void }): ChatMessage[] {
  const now = Date.now();
  const msgs: ChatMessage[] = [];
  snap.forEach((d) => {
    try {
      const raw = d.data() as Record<string, unknown> | undefined;
      if (!raw || typeof raw !== 'object') return;
      const serverTsObj = raw.serverTs as { toMillis?: () => number; seconds?: number } | null | undefined;
      const serverCreatedAt =
        typeof serverTsObj?.toMillis === 'function'
          ? serverTsObj.toMillis()
          : typeof serverTsObj?.seconds === 'number'
            ? serverTsObj.seconds * 1000
            : undefined;
      const m = {
        ...(raw as unknown as ChatMessage),
        ...(serverCreatedAt !== undefined ? { serverCreatedAt } : {}),
      };
      if (m && !isChatMessageExpired(m, now)) {
        msgs.push(m);
      } else if (m && m.id && db) {
        deleteDoc(doc(db, 'nf_app_chats', m.id)).catch(() => {});
      }
    } catch {
      // Skip malformed chat doc
    }
  });
  msgs.sort(compareChatMessages);
  return msgs;
}

function parseNotificationsSnap(snap: { forEach: (fn: (d: { data: () => unknown }) => void) => void }): AppNotification[] {
  const items: AppNotification[] = [];
  snap.forEach((d) => {
    const n = d.data() as AppNotification;
    if (n && n.title) items.push(n);
  });
  return selectTopNotifications(items, 45);
}

export function subscribeNfUsers(onUsers: (users: UserProfile[]) => void): () => void {
  if (!db) return () => {};
  return onSnapshot(
    query(collection(db, 'nf_app_users'), limit(250)),
    (snap) => onUsers(parseUsersSnap(snap)),
    (err) => console.warn('subscribeNfUsers error:', err?.message || err)
  );
}

export async function fetchNfUsersOnce(): Promise<UserProfile[] | null> {
  if (!db) return null;
  try {
    const snap = await getDocs(query(collection(db, 'nf_app_users'), limit(250)));
    return parseUsersSnap(snap);
  } catch {
    return null;
  }
}

export function subscribeNfMasjids(onMasjids: (masjids: Masjid[]) => void): () => void {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, 'nf_app_masjids'),
    (snap) => {
      onMasjids(parseMasjidsSnap(snap));
    },
    (err) => console.warn('subscribeNfMasjids error:', err?.message || err)
  );
}

export async function fetchNfMasjidsOnce(): Promise<Masjid[] | null> {
  if (!db) return null;
  try {
    const snap = await getDocs(collection(db, 'nf_app_masjids'));
    return parseMasjidsSnap(snap);
  } catch {
    return null;
  }
}

export function subscribeNfChats(onChats: (chats: ChatMessage[]) => void): () => void {
  if (!db) return () => {};
  return onSnapshot(
    query(collection(db, 'nf_app_chats'), orderBy('createdAt', 'desc'), limit(200)),
    (snap) => onChats(parseChatsSnap(snap)),
    (err) => console.warn('subscribeNfChats error:', err?.message || err)
  );
}

export async function fetchNfChatsOnce(): Promise<ChatMessage[] | null> {
  if (!db) return null;
  try {
    const snap = await getDocs(
      query(collection(db, 'nf_app_chats'), orderBy('createdAt', 'desc'), limit(200))
    );
    return parseChatsSnap(snap);
  } catch {
    return null;
  }
}

export function subscribeNfNotifications(
  onNotifs: (items: AppNotification[]) => void
): () => void {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, 'nf_app_notifications'),
    (snap) => onNotifs(parseNotificationsSnap(snap)),
    (err) => console.warn('subscribeNfNotifications error:', err?.message || err)
  );
}

export async function fetchNfNotificationsOnce(): Promise<AppNotification[] | null> {
  if (!db) return null;
  try {
    const snap = await getDocs(collection(db, 'nf_app_notifications'));
    return parseNotificationsSnap(snap);
  } catch {
    return null;
  }
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

export async function upsertNfUser(profile: UserProfile): Promise<void> {
  if (!db || profile.isGuest || !profile.id || profile.id === 'znshami' || profile.id.startsWith('guest-')) {
    return;
  }
  await setDoc(doc(db, 'nf_app_users', profile.id), stripUndefined(profile), { merge: true });
}

export async function patchNfUserFields(
  uid: string,
  fields: Record<string, unknown>
): Promise<void> {
  if (!db || !uid || uid === 'znshami' || uid.startsWith('guest-')) return;
  await setDoc(doc(db, 'nf_app_users', uid), stripUndefined(fields), { merge: true });
}

export async function upsertNfMasjid(masjid: Masjid): Promise<void> {
  if (!db) return;
  await setDoc(doc(db, 'nf_app_masjids', masjid.id), stripUndefined(masjid), { merge: true });
}

export async function markNfMasjidDeleted(masjid: Masjid): Promise<void> {
  if (!db) return;
  await setDoc(
    doc(db, 'nf_app_masjids', masjid.id),
    { id: masjid.id, name: masjid.name, deleted: true },
    { merge: true }
  );
}

export async function deleteNfMasjid(masjidId: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, 'nf_app_masjids', masjidId));
}

export async function sendNfChatMessage(msg: ChatMessage): Promise<void> {
  if (!db) return;
  const { deliveryStatus: _ignoredStatus, ...persistentMsg } = msg;
  await withTimeout(
    setDoc(doc(db, 'nf_app_chats', msg.id), {
      ...stripUndefined(persistentMsg),
      serverTs: serverTimestamp(),
    }),
    12000
  );
}

export async function editNfChatMessage(messageId: string, text: string): Promise<void> {
  if (!db) return;
  await setDoc(
    doc(db, 'nf_app_chats', messageId),
    { text, editedAt: Date.now() },
    { merge: true }
  );
}

/**
 * Merges read-receipt timestamps into `seenBy.<viewerUid>` for the specified
 * community chat message IDs without overwriting other members' timestamps.
 */
export async function markNfChatsSeen(
  messageIds: string[],
  viewerUid: string,
  seenAt = Date.now()
): Promise<void> {
  if (!db || !viewerUid || messageIds.length === 0) return;
  const firestore = db;
  const uniqueIds = Array.from(new Set(messageIds.filter(Boolean)));
  for (let i = 0; i < uniqueIds.length; i += 400) {
    const chunk = uniqueIds.slice(i, i + 400);
    const batch = writeBatch(firestore);
    for (const messageId of chunk) {
      batch.set(
        doc(firestore, 'nf_app_chats', messageId),
        { seenBy: { [viewerUid]: seenAt } },
        { merge: true }
      );
    }
    await batch.commit().catch(() => {});
  }
}

export async function pushNfNotification(notif: AppNotification): Promise<void> {
  if (!db) return;
  await setDoc(doc(db, 'nf_app_notifications', notif.id), stripUndefined(notif));
}

export async function deleteNfUser(
  uidOrUids: string | string[],
  email?: string | null
): Promise<void> {
  if (!db) return;
  const uidList = Array.isArray(uidOrUids) ? uidOrUids : [uidOrUids];
  const rawEmail = (email || '').trim();
  const normalizedEmail = rawEmail.toLowerCase();

  let docIdsToDelete = uidList.filter(
    (id) => Boolean(id) && id !== 'znshami' && !id.startsWith('guest-')
  );
  let ownedUids = new Set<string>(docIdsToDelete);

  // Fast targeted email queries instead of full-collection scan
  const distinctEmails = Array.from(new Set([rawEmail, normalizedEmail].filter(Boolean)));
  if (distinctEmails.length > 0) {
    try {
      const snaps = await withTimeout(
        Promise.all(
          distinctEmails.map((em) =>
            getDocs(query(collection(db!, 'nf_app_users'), where('email', '==', em)))
          )
        ),
        3000
      );
      const rows: Array<{ docId: string; dataId?: string; email?: string }> = [];
      for (const snap of snaps) {
        snap.forEach((d) => {
          const data = d.data() as Partial<UserProfile> | undefined;
          rows.push({ docId: d.id, dataId: data?.id, email: data?.email });
        });
      }
      const matched = findAccountUserDocIdsToDelete(rows, uidList, email);
      docIdsToDelete = matched.userDocIdsToDelete;
      ownedUids = matched.allOwnedUids;
    } catch {
      // Proceed with direct UID deletion
    }
  }

  await withTimeout(
    Promise.all(
      docIdsToDelete.map((id) => deleteDoc(doc(db!, 'nf_app_users', id)).catch(() => {}))
    ),
    3500
  ).catch(() => {});

  const uidArray = Array.from(ownedUids).slice(0, 10);
  if (uidArray.length > 0) {
    try {
      const [chatsSnap, notifsSnap] = await withTimeout(
        Promise.all([
          getDocs(query(collection(db, 'nf_app_chats'), where('senderId', 'in', uidArray))),
          getDocs(query(collection(db, 'nf_app_notifications'), where('actorId', 'in', uidArray))),
        ]),
        3000
      );
      const deletions: Array<Promise<unknown>> = [];
      chatsSnap.forEach((d) => {
        deletions.push(deleteDoc(doc(db!, 'nf_app_chats', d.id)).catch(() => {}));
      });
      notifsSnap.forEach((d) => {
        deletions.push(deleteDoc(doc(db!, 'nf_app_notifications', d.id)).catch(() => {}));
      });
      if (deletions.length > 0) {
        await withTimeout(Promise.all(deletions), 2500).catch(() => {});
      }
    } catch {
      // Ignore optional cleanup errors
    }
  }

  if (auth?.currentUser) {
    try {
      await deleteUser(auth.currentUser);
    } catch {
      // Firestore docs and history are already wiped cleanly above
    }
  }
}

export async function deleteNfChatMessage(messageId: string): Promise<void> {
  if (!db || !messageId) return;
  await deleteDoc(doc(db, 'nf_app_chats', messageId));
}

export async function createNfChatReport(report: ChatReport): Promise<void> {
  if (!db) return;
  await setDoc(doc(db, 'nf_app_reports', report.id), stripUndefined(report));
}

export function subscribeNfReports(onReports: (reports: ChatReport[]) => void): () => void {
  if (!db) return () => {};
  return onSnapshot(
    query(collection(db, 'nf_app_reports'), orderBy('createdAt', 'desc'), limit(150)),
    (snap) => {
      const items: ChatReport[] = [];
      snap.forEach((d) => {
        try {
          const data = d.data() as ChatReport | undefined;
          if (data && typeof data === 'object' && typeof data.messageId === 'string') {
            items.push({ ...data, id: data.id || d.id });
          }
        } catch {
          // Skip malformed report document
        }
      });
      onReports(items);
    },
    (err) => console.warn('subscribeNfReports error:', err?.message || err)
  );
}

export function subscribeNfBans(onBans: (bans: BanRecord[]) => void): () => void {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, 'nf_app_bans'),
    (snap) => {
      const list: BanRecord[] = [];
      snap.forEach((d) => {
        try {
          const data = d.data() as BanRecord | undefined;
          if (data && typeof data === 'object' && typeof data.status === 'string') {
            list.push({ ...data, id: data.id || d.id });
          }
        } catch {
          // Skip malformed ban document
        }
      });
      onBans(list);
    },
    (err) => console.warn('subscribeNfBans error:', err?.message || err)
  );
}

export function subscribeMyNfBan(
  uid: string | null | undefined,
  email: string | null | undefined,
  onBan: (ban: BanRecord | null) => void
): () => void {
  if (!db || !uid) {
    onBan(null);
    return () => {};
  }
  const firestore = db;
  let docBan: BanRecord | null = null;
  let emailBan: BanRecord | null = null;

  const emit = () => {
    onBan(docBan || emailBan || null);
  };

  const unsubDoc = onSnapshot(
    doc(firestore, 'nf_app_bans', uid),
    (snap) => {
      docBan = snap.exists() ? ({ ...(snap.data() as BanRecord), id: snap.id }) : null;
      emit();
    },
    () => {
      docBan = null;
      emit();
    }
  );

  const normalizedEmail = normalizeModerationEmail(email);
  let unsubEmail = () => {};
  if (normalizedEmail) {
    unsubEmail = onSnapshot(
      query(collection(firestore, 'nf_app_bans'), where('email', '==', normalizedEmail), limit(2)),
      (snap) => {
        let found: BanRecord | null = null;
        snap.forEach((d) => {
          const data = d.data() as BanRecord;
          if (data && data.status && !found) {
            found = { ...data, id: d.id };
          }
        });
        emailBan = found;
        emit();
      },
      () => {
        emailBan = null;
        emit();
      }
    );
  }

  return () => {
    unsubDoc();
    unsubEmail();
  };
}

export interface NfAppReleasePolicyRecord {
  minSupportedVersionCode: number;
  latestVersionName?: string;
  updateMessage?: string;
  updateUrl?: string;
  updatedAt?: number;
}

function parseAppReleasePolicyRecord(data: Record<string, unknown>): NfAppReleasePolicyRecord {
  return {
    minSupportedVersionCode: Number(data.minSupportedVersionCode || 0),
    latestVersionName: typeof data.latestVersionName === 'string' ? data.latestVersionName : undefined,
    updateMessage: typeof data.updateMessage === 'string' ? data.updateMessage : undefined,
    updateUrl: typeof data.updateUrl === 'string' ? data.updateUrl : undefined,
    updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : undefined,
  };
}

async function readAppReleasePolicyFromRest(): Promise<NfAppReleasePolicyRecord | null> {
  if (!firebaseConfig.projectId) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/nf_app_admin_config/app_release`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      fields?: Record<string, { stringValue?: string; integerValue?: string | number; doubleValue?: number }>;
    };
    const fields = json?.fields;
    if (!fields) return null;
    const readNum = (f?: { integerValue?: string | number; doubleValue?: number }) => {
      const raw = f?.integerValue ?? f?.doubleValue ?? 0;
      const n = Number(raw);
      return Number.isFinite(n) ? n : 0;
    };
    const updatedRaw = readNum(fields.updatedAt);
    return {
      minSupportedVersionCode: readNum(fields.minSupportedVersionCode),
      latestVersionName: typeof fields.latestVersionName?.stringValue === 'string' ? fields.latestVersionName.stringValue : undefined,
      updateMessage: typeof fields.updateMessage?.stringValue === 'string' ? fields.updateMessage.stringValue : undefined,
      updateUrl: typeof fields.updateUrl?.stringValue === 'string' ? fields.updateUrl.stringValue : undefined,
      updatedAt: updatedRaw > 0 ? updatedRaw : undefined,
    };
  } catch {
    return null;
  }
}

export async function fetchNfAppReleasePolicyOnce(): Promise<NfAppReleasePolicyRecord | null> {
  if (db && auth?.currentUser) {
    try {
      const snap = await getDoc(doc(db, 'nf_app_admin_config', 'app_release'));
      if (snap.exists()) {
        return parseAppReleasePolicyRecord(snap.data() as Record<string, unknown>);
      }
    } catch {
      // fall through to public REST read
    }
  }
  return readAppReleasePolicyFromRest();
}

export function subscribeNfAppReleasePolicy(
  onPolicy: (policy: NfAppReleasePolicyRecord | null) => void
): () => void {
  if (!db) return () => {};
  return onSnapshot(
    doc(db, 'nf_app_admin_config', 'app_release'),
    (snap) => {
      if (!snap.exists()) {
        onPolicy(null);
        return;
      }
      onPolicy(parseAppReleasePolicyRecord(snap.data() as Record<string, unknown>));
    },
    () => {}
  );
}

export function subscribeNfModerationConfig(
  onConfig: (config: ModerationConfig) => void
): () => void {
  if (!db) return () => {};
  return onSnapshot(
    doc(db, 'nf_app_admin_config', 'moderation'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<ModerationConfig>;
        onConfig({
          customBlockedWords: Array.isArray(data.customBlockedWords)
            ? data.customBlockedWords
            : [],
          autoFilterEnabled: data.autoFilterEnabled ?? true,
          autoWarnOnFilter: data.autoWarnOnFilter ?? true,
          updatedAt: data.updatedAt ?? Date.now(),
        });
      }
    },
    () => {}
  );
}

export const NOORFLOW_PUSH_API_BASE = process.env.EXPO_PUBLIC_PUSH_API_BASE || '';

export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  if (!auth?.currentUser) return null;
  try {
    return await withTimeout(auth.currentUser.getIdToken(forceRefresh), 5000);
  } catch {
    return null;
  }
}

export async function registerPushTokenWithServer(
  token: string,
  profileId: string,
  platform: 'android' | 'ios' = 'android'
): Promise<boolean> {
  const cleanToken = token.trim();
  if (!cleanToken || !NOORFLOW_PUSH_API_BASE) return false;
  const idToken = await getFirebaseIdToken();
  if (!idToken) return false;
  try {
    const res = await fetch(`${NOORFLOW_PUSH_API_BASE}/api/push/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        token: cleanToken,
        profileId,
        platform,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function triggerCommunityChatPushNotification(params: {
  messageId: string;
  senderProfileId: string;
  senderName: string;
  text?: string;
  hasImage?: boolean;
  hasAudio?: boolean;
  replyToSenderId?: string;
  replyToSenderName?: string;
}): Promise<void> {
  if (!NOORFLOW_PUSH_API_BASE) return;
  const idToken = await getFirebaseIdToken();
  if (!idToken) return;
  try {
    await fetch(`${NOORFLOW_PUSH_API_BASE}/api/push/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(params),
    });
  } catch {
    // non-fatal; Firestore delivery still works for active devices
  }
}

