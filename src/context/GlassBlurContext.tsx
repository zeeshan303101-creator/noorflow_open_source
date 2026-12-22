import React, { createContext, useContext } from 'react';
import type { ComponentRef, RefObject } from 'react';
import type { Animated, View } from 'react-native';

export type BlurTargetRef = RefObject<ComponentRef<typeof View> | null>;

const GlassBlurContext = createContext<BlurTargetRef | undefined>(undefined);
const GlassOverlayBlurContext = createContext<BlurTargetRef | undefined>(undefined);
const GlassScrollYContext = createContext<Animated.Value | undefined>(undefined);

export const GlassBlurProvider: React.FC<{
  backdropRef: BlurTargetRef;
  contentRef?: BlurTargetRef;
  scrollY?: Animated.Value;
  children: React.ReactNode;
}> = ({ backdropRef, contentRef, scrollY, children }) => (
  <GlassBlurContext.Provider value={backdropRef}>
    <GlassOverlayBlurContext.Provider value={contentRef ?? backdropRef}>
      <GlassScrollYContext.Provider value={scrollY}>{children}</GlassScrollYContext.Provider>
    </GlassOverlayBlurContext.Provider>
  </GlassBlurContext.Provider>
);

export function useGlassBlurTarget(): BlurTargetRef | undefined {
  return useContext(GlassBlurContext);
}

export function useGlassOverlayBlurTarget(): BlurTargetRef | undefined {
  return useContext(GlassOverlayBlurContext);
}

export function useGlassScrollY(): Animated.Value | undefined {
  return useContext(GlassScrollYContext);
}
