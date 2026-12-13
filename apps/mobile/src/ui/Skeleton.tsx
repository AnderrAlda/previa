import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Platform, type DimensionValue } from 'react-native';
import { color, radius } from '../theme';

// A grey placeholder in the shape of what is loading. Pulses unless the system asks for reduced motion.
export function Skeleton({ width = '100%', height, round = false }: { width?: DimensionValue; height: number; round?: boolean }) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    const useNativeDriver = Platform.OS !== 'web';
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced || cancelled) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver }),
          Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver }),
        ]),
      );
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [opacity]);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height, opacity, backgroundColor: color.raised, borderRadius: round ? radius.full : radius.md }}
    />
  );
}
