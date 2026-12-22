import { isRunningInExpoGo } from 'expo';
import type * as NotificationTypes from 'expo-notifications';
import { Platform } from 'react-native';
import { AppNotification, Masjid } from '../types/noorflow';
import { PRAYER_META, PRAYER_ORDER, timeToMinutes } from './prayerTimes';

// Android Expo Go can throw even when importing the notifications package.
// Keep native notifications in development/standalone builds; preview without them in Expo Go.
const Notifications: typeof NotificationTypes | null =
  Platform.OS === 'android' && isRunningInExpoGo()
    ? null
    : require('expo-notifications');

const CHANNEL_ID = 'noorflow-alerts';
const CHAT_CHANNEL_ID = 'noorflow-community-chat';

let communityChatForegroundActive = false;
const notifiedChatMsgIds = new Set<string>();

export function isAdminBroadcastNotification(alert?: AppNotification | null): boolean {
  if (!alert) return false;
  return alert.actorId === 'noorflow-admin' || alert.id.startsWith('admin_notif_');
}

export function markCommunityChatMessageNotified(messageId?: string): void {
  if (!messageId) return;
  notifiedChatMsgIds.add(messageId);
  if (notifiedChatMsgIds.size > 300) {
    const first = notifiedChatMsgIds.values().next().value;
    if (first) notifiedChatMsgIds.delete(first);
  }
}

export function hasNotifiedCommunityChatMessage(messageId?: string): boolean {
  return Boolean(messageId && notifiedChatMsgIds.has(messageId));
}

export function setCommunityChatForegroundFlag(active: boolean): void {
  communityChatForegroundActive = active;
}

Notifications?.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification.request.content.data as { type?: string; messageId?: string } | undefined;
    if (data?.type === 'community_chat') {
      if (communityChatForegroundActive) {
        return {
          shouldShowAlert: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
          shouldShowBanner: false,
          shouldShowList: false,
        };
      }
      if (data.messageId && hasNotifiedCommunityChatMessage(data.messageId)) {
        return {
          shouldShowAlert: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
          shouldShowBanner: false,
          shouldShowList: false,
        };
      }
      if (data.messageId) markCommunityChatMessageNotified(data.messageId);
    }
    return {
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    };
  },
});

export async function ensureNotificationChannel() {
  if (Notifications && Platform.OS === 'android') {
    await Promise.all([
      Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'NoorFlow Alerts & Jamaat Reminders',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 180, 250],
        lightColor: '#0A7E51',
        sound: 'default',
      }),
      Notifications.setNotificationChannelAsync(CHAT_CHANNEL_ID, {
        name: 'Community Chat Messages',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 220, 120, 220],
        lightColor: '#E09214',
        sound: 'default',
        enableVibrate: true,
        showBadge: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      }),
    ]);
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (!Notifications || Platform.OS === 'web') return false;
  try {
    await ensureNotificationChannel();
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function registerForNativePushTokenAsync(): Promise<{
  token: string;
  platform: 'android' | 'ios';
} | null> {
  if (!Notifications || Platform.OS === 'web') return null;
  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return null;
    const deviceToken = await Notifications.getDevicePushTokenAsync();
    const token = typeof deviceToken?.data === 'string' ? deviceToken.data.trim() : '';
    if (!token) return null;
    return {
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    };
  } catch {
    return null;
  }
}

export function subscribeNativePushTokenUpdates(
  onToken: (token: string, platform: 'android' | 'ios') => void
): () => void {
  if (!Notifications || Platform.OS === 'web') return () => {};
  const sub = Notifications.addPushTokenListener((deviceToken) => {
    const token = typeof deviceToken?.data === 'string' ? deviceToken.data.trim() : '';
    if (token) {
      onToken(token, Platform.OS === 'ios' ? 'ios' : 'android');
    }
  });
  return () => sub.remove();
}

function getImmediateTrigger(): NotificationTypes.NotificationTriggerInput {
  return Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null;
}

export async function sendTestJamaatReminder(masjidName: string): Promise<boolean> {
  if (!Notifications) return false;
  const granted = await requestNotificationPermissions();
  if (!granted) return false;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Jamaat Reminder · NoorFlow',
      body: `10 minutes until Jamaat at ${masjidName}.`,
      sound: true,
    },
    trigger: getImmediateTrigger(),
  });
  return true;
}

export async function syncDailyJamaatReminders(masjid: Masjid, enabled: boolean): Promise<void> {
  if (!Notifications || Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of scheduled) {
      if (item.identifier.startsWith('jamaat-')) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }
    if (!enabled) return;
    const granted = await requestNotificationPermissions();
    if (!granted) return;

    for (const p of PRAYER_ORDER) {
      const slot = masjid.timings[p];
      const totalMins = (timeToMinutes(slot.jamaat) - 10 + 24 * 60) % (24 * 60);
      const hour = Math.floor(totalMins / 60);
      const minute = totalMins % 60;
      await Notifications.scheduleNotificationAsync({
        identifier: `jamaat-${p}`,
        content: {
          title: `${PRAYER_META[p].label.replace(' (Zohar)', '')} Jamaat in 10 min`,
          body: `${masjid.name} · Jamaat starts soon`,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          channelId: CHANNEL_ID,
          hour,
          minute,
        },
      });
    }
  } catch {
    // Ignore scheduling issues on unsupported simulators
  }
}

export function formatCommunityChatNotification(params: {
  senderName: string;
  text?: string;
  hasImage?: boolean;
  replyToSenderId?: string;
  replyToSenderName?: string;
  currentUserId: string;
  firebaseUid?: string | null;
}): { title: string; body: string } {
  const preview =
    params.hasImage && !params.text ? '📷 Sent a photo' : params.text || 'New message';
  const repliedToMe = Boolean(
    params.replyToSenderId &&
      (params.replyToSenderId === params.currentUserId ||
        (params.firebaseUid && params.replyToSenderId === params.firebaseUid))
  );
  if (repliedToMe) {
    return {
      title: `${params.senderName} replied to you`,
      body: preview,
    };
  }
  if (params.replyToSenderName) {
    return {
      title: `${params.senderName} replied to ${params.replyToSenderName}`,
      body: preview,
    };
  }
  return {
    title: `${params.senderName} · Community Chat`,
    body: preview,
  };
}

/**
 * Strictly silent for sender: notify ONLY when another member sends a message.
 */
export async function notifyIncomingCommunityMessage(params: {
  messageId?: string;
  senderId: string;
  currentUserId: string;
  firebaseUid?: string | null;
  senderName: string;
  text?: string;
  hasImage?: boolean;
  replyToSenderId?: string;
  replyToSenderName?: string;
}): Promise<void> {
  if (
    !Notifications ||
    !params.senderId ||
    params.senderId === params.currentUserId ||
    (params.firebaseUid && params.senderId === params.firebaseUid)
  ) {
    return;
  }
  if (params.messageId && hasNotifiedCommunityChatMessage(params.messageId)) return;
  if (communityChatForegroundActive) return;
  const granted = await requestNotificationPermissions();
  if (!granted) return;
  if (params.messageId) markCommunityChatMessageNotified(params.messageId);
  const formatted = formatCommunityChatNotification(params);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: formatted.title,
      body: formatted.body,
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.MAX,
      data: { type: 'community_chat', senderId: params.senderId, messageId: params.messageId },
    },
    trigger: Platform.OS === 'android' ? { channelId: CHAT_CHANNEL_ID } : null,
  });
}

export function subscribeNotificationTap(onOpenCommunityChat: () => void): () => void {
  if (!Notifications || Platform.OS === 'web') return () => {};
  let active = true;
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (!active || !response) return;
      const data = response.notification.request.content.data as { type?: string } | undefined;
      if (data?.type === 'community_chat') {
        onOpenCommunityChat();
      }
    })
    .catch(() => {});
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as { type?: string } | undefined;
    if (data?.type === 'community_chat') {
      onOpenCommunityChat();
    }
  });
  return () => {
    active = false;
    sub.remove();
  };
}

/**
 * Fires system banner & sound for community alerts (new member joined, masjid added, timings updated).
 * Admin broadcasts stay inside the app interface and never trigger OS notifications.
 */
export async function notifyCommunityAlert(
  alert: AppNotification,
  currentUserId: string
): Promise<void> {
  if (!Notifications || !alert || alert.actorId === currentUserId || isAdminBroadcastNotification(alert)) return;
  const granted = await requestNotificationPermissions();
  if (!granted) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: alert.title,
      body: alert.detail || 'Open NoorFlow to view updates.',
      sound: true,
    },
    trigger: getImmediateTrigger(),
  });
}
