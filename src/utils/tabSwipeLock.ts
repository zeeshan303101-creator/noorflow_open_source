let lockDepth = 0;
let lockedUntil = 0;

/**
 * Temporarily suppresses parent horizontal tab swipes while an interactive
 * horizontal child control (calendar strip, wave chart, Qibla slider) owns the touch.
 */
export function lockTabSwipe(durationMs = 800): void {
  lockDepth = Math.max(0, lockDepth) + 1;
  lockedUntil = Math.max(lockedUntil, Date.now() + durationMs);
}

export function unlockTabSwipe(): void {
  lockDepth = Math.max(0, lockDepth - 1);
  if (lockDepth === 0) {
    lockedUntil = 0;
  }
}

export function isTabSwipeLocked(): boolean {
  return lockDepth > 0 || Date.now() < lockedUntil;
}
