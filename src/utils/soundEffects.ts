import { DeviceEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';

export interface VoiceRecordingResult {
  dataUrl: string;
  durationSec: number;
}

export interface VoiceProgressEvent {
  messageId: string;
  positionMs: number;
  durationMs: number;
}

interface NativeSoundModule {
  playPrayerDroplet: (variant: string) => void;
  playTasbihDroplet: (milestone: boolean) => void;
  playSlideWhoosh: (progress: number) => void;
  startVoiceRecording?: () => Promise<boolean>;
  stopVoiceRecording?: () => Promise<VoiceRecordingResult>;
  cancelVoiceRecording?: () => Promise<boolean>;
  playVoiceDataUrl?: (
    dataUrl: string,
    messageId: string,
    speed: number,
    startPositionMs: number
  ) => Promise<{ durationSec: number; durationMs?: number; playingId: string }>;
  seekVoiceTo?: (messageId: string, positionMs: number) => Promise<boolean>;
  setVoicePlaybackSpeed?: (speed: number) => Promise<boolean>;
  stopVoicePlayback?: () => Promise<boolean>;
  compressImageToDataUrl?: (uri: string, maxDim: number, maxBytes: number) => Promise<string>;
}

const nativeSound: NativeSoundModule | undefined = NativeModules.NoorFlowSound;

// Web Audio fallback for `expo start --web`
let webAudioCtx: AudioContext | null = null;
function getWebAudioContext(): AudioContext | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const Ctx =
    (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
      .AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!webAudioCtx) webAudioCtx = new Ctx();
  if (webAudioCtx.state === 'suspended') {
    webAudioCtx.resume().catch(() => {});
  }
  return webAudioCtx;
}

/**
 * Slide whoosh/air sound intentionally disabled so dragging remains silent until droplet completion.
 */
export function playSlideWhoosh(_progress: number): void {
  // No-op: only play completion droplet
}

/**
 * Rich, layered crystal water-plunge droplet specifically for Prayer Check-In slide completion.
 * Intentionally deeper and warmer with a harmonic fifth & micro-ripple echo, distinct from Tasbih bead taps.
 */
export function playPrayerSlideDroplet(variant: 'jamaat' | 'qaza' | 'unmark' = 'jamaat'): void {
  if (Platform.OS === 'android' && nativeSound?.playPrayerDroplet) {
    try {
      nativeSound.playPrayerDroplet(variant);
    } catch {
      // Ignore native audio errors
    }
    return;
  }

  const ctx = getWebAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const baseStart = variant === 'jamaat' ? 520 : 440;
    const basePeak = variant === 'jamaat' ? 1080 : 900;

    const dropOsc = ctx.createOscillator();
    const dropGain = ctx.createGain();
    dropOsc.type = 'sine';
    dropOsc.frequency.setValueAtTime(baseStart, now);
    dropOsc.frequency.exponentialRampToValueAtTime(basePeak, now + 0.042);
    dropOsc.frequency.exponentialRampToValueAtTime(basePeak * 0.88, now + 0.16);
    dropGain.gain.setValueAtTime(0.001, now);
    dropGain.gain.linearRampToValueAtTime(0.26, now + 0.005);
    dropGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
    dropOsc.connect(dropGain);
    dropGain.connect(ctx.destination);
    dropOsc.start(now);
    dropOsc.stop(now + 0.26);

    const rippleTime = now + 0.064;
    const rippleOsc = ctx.createOscillator();
    const rippleGain = ctx.createGain();
    rippleOsc.type = 'sine';
    rippleOsc.frequency.setValueAtTime(basePeak * 1.06, rippleTime);
    rippleOsc.frequency.exponentialRampToValueAtTime(basePeak * 1.24, rippleTime + 0.032);
    rippleGain.gain.setValueAtTime(0.0005, rippleTime);
    rippleGain.gain.linearRampToValueAtTime(0.09, rippleTime + 0.005);
    rippleGain.gain.exponentialRampToValueAtTime(0.0005, rippleTime + 0.18);
    rippleOsc.connect(rippleGain);
    rippleGain.connect(ctx.destination);
    rippleOsc.start(rippleTime);
    rippleOsc.stop(rippleTime + 0.18);
  } catch {
    // Ignore audio context errors
  }
}

/**
 * Crisp, snappy glassy water-bead droplet specifically for Tasbih-e-Fatimah & Digital Tasbih taps.
 * Higher pitched and brighter (and double-bead ascending chime on 33/66/100 milestones),
 * clearly distinct from the Prayer Check-In slide sound.
 */
export function playTasbihDroplet(milestone = false): void {
  if (Platform.OS === 'android' && nativeSound?.playTasbihDroplet) {
    try {
      nativeSound.playTasbihDroplet(Boolean(milestone));
    } catch {
      // Ignore native audio errors
    }
    return;
  }

  const ctx = getWebAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const triggerBead = (startAt: number, f0: number, f1: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, startAt);
      osc.frequency.exponentialRampToValueAtTime(f1, startAt + 0.032);
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.linearRampToValueAtTime(0.24, startAt + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, startAt + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.14);
    };

    triggerBead(now, 920, 2240);
    if (milestone) {
      triggerBead(now + 0.085, 1220, 2860);
    }
  } catch {
    // Ignore audio context errors
  }
}

export async function requestMicrophonePermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const already = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    if (already) return true;
    const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
      title: 'Microphone Permission',
      message: 'NoorFlow needs microphone access to record voice messages in Community Chat.',
      buttonPositive: 'Allow',
      buttonNegative: 'Cancel',
    });
    return res === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

export async function startVoiceRecording(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeSound?.startVoiceRecording) {
    throw new Error('Voice recording is supported on Android devices.');
  }
  const allowed = await requestMicrophonePermission();
  if (!allowed) {
    throw new Error('Microphone permission denied');
  }
  return nativeSound.startVoiceRecording();
}

export async function stopVoiceRecording(): Promise<VoiceRecordingResult> {
  if (Platform.OS !== 'android' || !nativeSound?.stopVoiceRecording) {
    throw new Error('Voice recording unavailable');
  }
  return nativeSound.stopVoiceRecording();
}

export async function cancelVoiceRecording(): Promise<void> {
  if (Platform.OS === 'android' && nativeSound?.cancelVoiceRecording) {
    try {
      await nativeSound.cancelVoiceRecording();
    } catch {
      // Ignore cleanup errors
    }
  }
}

export async function playVoiceDataUrl(
  dataUrl: string,
  messageId: string,
  speed = 1,
  startPositionMs = 0
): Promise<{ durationSec: number; durationMs?: number; playingId: string } | null> {
  if (Platform.OS === 'android' && nativeSound?.playVoiceDataUrl) {
    return nativeSound.playVoiceDataUrl(dataUrl, messageId, speed, Math.max(0, startPositionMs));
  }
  if (Platform.OS === 'web' && typeof Audio !== 'undefined') {
    const audio = new Audio(dataUrl);
    audio.playbackRate = speed;
    if (startPositionMs > 0) {
      audio.currentTime = startPositionMs / 1000;
    }
    await audio.play();
    const durSec = Math.max(1, Math.round(audio.duration || 1));
    return { durationSec: durSec, durationMs: durSec * 1000, playingId: messageId };
  }
  return null;
}

export async function seekVoiceTo(messageId: string, positionMs: number): Promise<boolean> {
  if (Platform.OS === 'android' && nativeSound?.seekVoiceTo) {
    try {
      return await nativeSound.seekVoiceTo(messageId, Math.max(0, positionMs));
    } catch {
      return false;
    }
  }
  return false;
}

export async function setVoicePlaybackSpeed(speed: number): Promise<void> {
  if (Platform.OS === 'android' && nativeSound?.setVoicePlaybackSpeed) {
    try {
      await nativeSound.setVoicePlaybackSpeed(speed);
    } catch {
      // Ignore speed adjustment errors
    }
  }
}

export async function stopVoicePlayback(): Promise<void> {
  if (Platform.OS === 'android' && nativeSound?.stopVoicePlayback) {
    try {
      await nativeSound.stopVoicePlayback();
    } catch {
      // Ignore playback stop errors
    }
  }
}

export function subscribeVoiceEnded(onEnded: (messageId: string) => void): () => void {
  const sub = DeviceEventEmitter.addListener('nfVoiceEnded', (messageId: string) => {
    onEnded(messageId);
  });
  return () => sub.remove();
}

export function subscribeVoiceProgress(
  onProgress: (ev: VoiceProgressEvent) => void
): () => void {
  const sub = DeviceEventEmitter.addListener('nfVoiceProgress', (ev: VoiceProgressEvent) => {
    if (ev && typeof ev.messageId === 'string') {
      onProgress(ev);
    }
  });
  return () => sub.remove();
}

export async function compressImageDataUrl(
  uri: string,
  fallbackBase64?: string | null,
  maxDim = 820,
  maxBytes = 56_000
): Promise<string | null> {
  if (Platform.OS === 'android' && nativeSound?.compressImageToDataUrl && uri) {
    try {
      return await nativeSound.compressImageToDataUrl(uri, maxDim, maxBytes);
    } catch {
      // Fall back cleanly if stream unavailable
    }
  }
  if (fallbackBase64) {
    return fallbackBase64.startsWith('data:')
      ? fallbackBase64
      : `data:image/jpeg;base64,${fallbackBase64}`;
  }
  return uri || null;
}
