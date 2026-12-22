import { NativeModules, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export type HapticKind =
  | 'tap'
  | 'tick'
  | 'selection'
  | 'toggleOn'
  | 'toggleOff'
  | 'success'
  | 'warning'
  | 'error'
  | 'longPress'
  | 'gestureStart'
  | 'threshold';

interface NativeHapticsModule {
  perform?: (kind: string) => void;
  markFullyDrawn?: () => void;
}

const nativeHaptics: NativeHapticsModule | undefined = NativeModules.NoorFlowHaptics;

let hapticsEnabled = true;
let lastFiredAt = 0;
const MIN_TICK_INTERVAL_MS = 24;

function dispatch(kind: HapticKind, respectThrottle = false): void {
  if (!hapticsEnabled) return;
  const nowMs = Date.now();
  if (respectThrottle && nowMs - lastFiredAt < MIN_TICK_INTERVAL_MS) return;
  lastFiredAt = nowMs;

  if (Platform.OS === 'android' && nativeHaptics?.perform) {
    try {
      nativeHaptics.perform(kind);
      return;
    } catch {
      // Fall back to expo-haptics cleanly
    }
  }

  switch (kind) {
    case 'tick':
    case 'selection':
    case 'gestureStart':
    case 'toggleOff':
      Haptics.selectionAsync().catch(() => {});
      break;
    case 'success':
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      break;
    case 'warning':
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      break;
    case 'error':
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      break;
    case 'longPress':
    case 'threshold':
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      break;
    default:
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      break;
  }
}

export const HapticManager = {
  setEnabled(enabled: boolean): void {
    hapticsEnabled = Boolean(enabled);
  },
  isEnabled(): boolean {
    return hapticsEnabled;
  },
  trigger(kind: HapticKind): void {
    dispatch(kind, kind === 'tick' || kind === 'selection');
  },
  tap(): void {
    dispatch('tap', false);
  },
  selection(): void {
    dispatch('selection', true);
  },
  toggle(nextOn: boolean): void {
    dispatch(nextOn ? 'toggleOn' : 'toggleOff', false);
  },
  success(): void {
    dispatch('success', false);
  },
  warning(): void {
    dispatch('warning', false);
  },
  error(): void {
    dispatch('error', false);
  },
  longPress(): void {
    dispatch('longPress', false);
  },
  gestureStart(): void {
    dispatch('gestureStart', true);
  },
  threshold(): void {
    dispatch('threshold', false);
  },
  markFullyDrawn(): void {
    if (Platform.OS === 'android') {
      try {
        nativeHaptics?.markFullyDrawn?.();
      } catch {
        // Ignore
      }
    }
  },
};
