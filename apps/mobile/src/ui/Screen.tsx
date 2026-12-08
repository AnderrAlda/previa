import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { color, space } from '../theme';

// Tab screens sit above the tab bar, which already pads the bottom inset.
// `bleed` drops the side padding for edge-to-edge content; the screen then pads its own text with `screenPadding`.
export function Screen({
  children,
  edges = ['top'],
  bleed = false,
}: {
  children: ReactNode;
  edges?: Edge[];
  bleed?: boolean;
}) {
  return (
    <SafeAreaView style={styles.root} edges={edges}>
      <View style={[styles.body, !bleed && screenPadding]}>{children}</View>
    </SafeAreaView>
  );
}

export const screenPadding = { paddingHorizontal: space.lg };

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  body: { flex: 1, paddingTop: space.xl, gap: space.md },
});
