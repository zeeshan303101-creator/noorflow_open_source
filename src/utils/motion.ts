import { useEffect, useState } from 'react';
import { AccessibilityInfo, Easing } from 'react-native';
import { HapticManager } from './haptics';

export const MOTION = {
  tabSlideMs: 280,
  pressInMs: 32,
  dialogInMs: 220,
  cardStaggerMs: 40,
  meshDriftMs: 32000,
  easeOutCubic: Easing.out(Easing.cubic),
  easeInOutSine: Easing.inOut(Easing.sin),
} as const;

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduced(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduced(Boolean(enabled));
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  return reduced;
}

export function triggerLightHaptic(): void {
  HapticManager.tap();
}

export function triggerSuccessHaptic(): void {
  HapticManager.success();
}
