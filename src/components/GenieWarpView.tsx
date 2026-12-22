import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  NativeSyntheticEvent,
  Platform,
  requireNativeComponent,
  StyleProp,
  UIManager,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import { useReducedMotion } from '../utils/motion';

export interface GenieOriginRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type GenieWarpPhase = 'idle' | 'open' | 'close';

interface NativeGenieWarpProps extends ViewProps {
  warpPhase?: GenieWarpPhase;
  warpKey?: number;
  originX?: number;
  originY?: number;
  originW?: number;
  originH?: number;
  onWarpComplete?: (event: NativeSyntheticEvent<{ phase: GenieWarpPhase; warpKey: number }>) => void;
}

const NATIVE_VIEW_NAME = 'NoorFlowGenieWarpView';

const hasNativeGenieView =
  Platform.OS === 'android' &&
  (typeof (UIManager as unknown as { hasViewManagerConfig?: (name: string) => boolean }).hasViewManagerConfig === 'function'
    ? Boolean((UIManager as unknown as { hasViewManagerConfig: (name: string) => boolean }).hasViewManagerConfig(NATIVE_VIEW_NAME))
    : typeof UIManager.getViewManagerConfig === 'function' && Boolean(UIManager.getViewManagerConfig(NATIVE_VIEW_NAME)));

const NativeGenieWarpView = hasNativeGenieView
  ? requireNativeComponent<NativeGenieWarpProps>(NATIVE_VIEW_NAME)
  : null;

/**
 * Measures an arbitrary React Native element in window dp coordinates for Genie warp anchoring.
 */
export function measureViewOrigin(
  view: { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null | undefined,
  cb: (origin: GenieOriginRect | null) => void
): void {
  if (!view || typeof view.measureInWindow !== 'function') {
    cb(null);
    return;
  }
  try {
    view.measureInWindow((x, y, width, height) => {
      if (Number.isFinite(x) && Number.isFinite(y) && width > 0 && height > 0) {
        cb({ x, y, width, height });
      } else {
        cb(null);
      }
    });
  } catch {
    cb(null);
  }
}

interface GenieWarpContainerProps {
  warpPhase: GenieWarpPhase;
  warpKey: number;
  origin?: GenieOriginRect | null;
  style?: StyleProp<ViewStyle>;
  onWarpComplete?: (phase: GenieWarpPhase) => void;
  children: React.ReactNode;
}

/**
 * Renders hardware Android `Canvas.drawBitmapMesh` macOS Genie Open/Close warp when supported,
 * with a crisp spring-scale + opacity fallback on iOS/Web/reduced-motion devices.
 */
export const GenieWarpContainer: React.FC<GenieWarpContainerProps> = React.memo(
  ({ warpPhase, warpKey, origin, style, onWarpComplete, children }) => {
    const reducedMotion = useReducedMotion();
    const completedKeyRef = useRef<string>('');
    const fallbackOpacity = useRef(new Animated.Value(warpPhase === 'open' ? 0 : 1)).current;
    const fallbackScale = useRef(new Animated.Value(warpPhase === 'open' ? 0.86 : 1)).current;
    const fallbackY = useRef(new Animated.Value(warpPhase === 'open' ? 28 : 0)).current;

    const useNative = Boolean(NativeGenieWarpView) && !reducedMotion;

    const notifyCompleteOnce = (phase: GenieWarpPhase, key: number) => {
      const token = `${phase}:${key}`;
      if (completedKeyRef.current === token) return;
      completedKeyRef.current = token;
      onWarpComplete?.(phase);
    };

    // Safety timeout so close/open never stalls even if native view drops a frame or detaches early
    useEffect(() => {
      if (warpPhase === 'idle' || !useNative) return;
      const ms = warpPhase === 'open' ? 490 : 420;
      const timer = setTimeout(() => {
        notifyCompleteOnce(warpPhase, warpKey);
      }, ms);
      return () => clearTimeout(timer);
    }, [warpPhase, warpKey, useNative]);

    // Fallback JS/reduced-motion animation when native view is unavailable
    useEffect(() => {
      if (useNative || warpPhase === 'idle') return;
      if (reducedMotion) {
        fallbackOpacity.setValue(warpPhase === 'close' ? 0 : 1);
        fallbackScale.setValue(1);
        fallbackY.setValue(0);
        const t = setTimeout(() => notifyCompleteOnce(warpPhase, warpKey), 16);
        return () => clearTimeout(t);
      }

      if (warpPhase === 'open') {
        fallbackOpacity.setValue(0.2);
        fallbackScale.setValue(0.84);
        fallbackY.setValue(24);
        Animated.parallel([
          Animated.timing(fallbackOpacity, {
            toValue: 1,
            duration: 210,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(fallbackScale, {
            toValue: 1,
            stiffness: 260,
            damping: 24,
            mass: 0.9,
            useNativeDriver: true,
          }),
          Animated.spring(fallbackY, {
            toValue: 0,
            stiffness: 260,
            damping: 24,
            mass: 0.9,
            useNativeDriver: true,
          }),
        ]).start(() => notifyCompleteOnce('open', warpKey));
      } else {
        Animated.parallel([
          Animated.timing(fallbackOpacity, {
            toValue: 0,
            duration: 190,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(fallbackScale, {
            toValue: 0.82,
            duration: 190,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start(() => notifyCompleteOnce('close', warpKey));
      }
    }, [warpPhase, warpKey, useNative, reducedMotion]);

    if (useNative && NativeGenieWarpView) {
      return (
        <NativeGenieWarpView
          style={style}
          collapsable={false}
          warpPhase={warpPhase}
          warpKey={warpKey}
          originX={origin?.x ?? -1}
          originY={origin?.y ?? -1}
          originW={origin?.width ?? 0}
          originH={origin?.height ?? 0}
          onWarpComplete={(e) => {
            const p = e?.nativeEvent?.phase || warpPhase;
            const k = typeof e?.nativeEvent?.warpKey === 'number' ? e.nativeEvent.warpKey : warpKey;
            notifyCompleteOnce(p, k);
          }}
        >
          {children}
        </NativeGenieWarpView>
      );
    }

    return (
      <View style={style}>
        <Animated.View
          style={{
            flex: 1,
            opacity: fallbackOpacity,
            transform: [{ translateY: fallbackY }, { scale: fallbackScale }],
          }}
        >
          {children}
        </Animated.View>
      </View>
    );
  }
);

/**
 * Coordinates open/close Genie warp lifecycle for full-screen overlays opened from a measured trigger.
 */
export function useGenieModalWarp(genieKey: number, onFinalClose: () => void) {
  const hasGenieOpen = genieKey > 0;
  const [warpPhase, setWarpPhase] = useState<GenieWarpPhase>(hasGenieOpen ? 'open' : 'idle');
  const [warpKey, setWarpKey] = useState<number>(hasGenieOpen ? genieKey : 0);
  const closingRef = useRef(false);
  const onFinalCloseRef = useRef(onFinalClose);
  onFinalCloseRef.current = onFinalClose;

  useEffect(() => {
    if (genieKey > 0) {
      closingRef.current = false;
      setWarpKey(genieKey);
      setWarpPhase('open');
    } else {
      closingRef.current = false;
      setWarpPhase('idle');
    }
  }, [genieKey]);

  const requestClose = useCallback(() => {
    if (!hasGenieOpen) {
      onFinalCloseRef.current();
      return;
    }
    if (closingRef.current) return;
    closingRef.current = true;
    setWarpKey((prev) => prev + 1000);
    setWarpPhase('close');
  }, [hasGenieOpen]);

  const handleWarpComplete = useCallback((phase: GenieWarpPhase) => {
    if (phase === 'open') {
      setWarpPhase('idle');
    } else if (phase === 'close') {
      onFinalCloseRef.current();
    }
  }, []);

  return {
    hasGenieOpen,
    warpPhase,
    warpKey,
    requestClose,
    handleWarpComplete,
  };
}
