import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { color, radius } from '../theme';

const HOLES = [0, 1, 2, 3];

// The empty frame of a film strip, where a photo would go: a place nobody has shot yet.
// Decorative only; the row it sits in carries the name.
export function FilmSlot({ style, children }: { style?: ViewStyle; children?: ReactNode }) {
  return (
    <View style={[styles.frame, style]} aria-hidden>
      {children}
      {[styles.left, styles.right].map((side, i) => (
        <View key={i} style={[styles.holes, side]}>
          {HOLES.map((h) => (
            <View key={h} style={styles.hole} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: color.raised,
    borderRadius: radius.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  holes: { position: 'absolute', top: 0, bottom: 0, width: 8, justifyContent: 'space-evenly', alignItems: 'center' },
  left: { left: 0 },
  right: { right: 0 },
  hole: { width: 4, height: 5, borderRadius: 1, backgroundColor: color.bg },
});
