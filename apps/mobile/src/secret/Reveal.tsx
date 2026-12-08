import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

// The unlock: a row that was behind a padlock fades and rises into place, once, on mount.
// Short on purpose (the app keeps animations few and quick) and skipped with reduce motion.
export function Reveal({ animate, children }: { animate: boolean; children: ReactNode }) {
  const progress = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!animate) return;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) progress.setValue(1);
      else Animated.timing(progress, { toValue: 1, duration: 260, useNativeDriver: true }).start();
    });
    return () => {
      cancelled = true;
    };
    // Mount-only: a row animates the first time it shows up, never on later renders.
  }, []);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  return <Animated.View style={{ opacity: progress, transform: [{ translateY }] }}>{children}</Animated.View>;
}
