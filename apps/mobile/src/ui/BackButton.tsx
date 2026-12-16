import { t } from '@previa/core';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { color, radius, size, space } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

// Back to the previous screen, or to `fallback` when the screen was opened directly (a link, a notification),
// so no screen is ever a dead end.
export function BackButton({ fallback = '/' }: { fallback?: Href }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.common.back}
      testID="back"
      onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
      hitSlop={space.md}
      style={styles.back}
    >
      <Icon name="back" tone="muted" />
      <Text tone="muted">{t.common.back}</Text>
    </Pressable>
  );
}

// Close a modal (check-in, camera, a list form): the same place and size as BackButton, with ✕ instead of ‹.
// Without `onPress` it goes back, or to `fallback` when the modal was opened directly.
export function CloseButton({ fallback = '/', onPress }: { fallback?: Href; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.common.close}
      testID="close"
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace(fallback)))}
      hitSlop={space.md}
      style={styles.back}
    >
      <Icon name="close" tone="muted" />
      <Text tone="muted">{t.common.close}</Text>
    </Pressable>
  );
}

// The top of a detail screen, which has no tab bar: back on the left, check-in one tap away on the right.
// `checkIn` is where the check-in opens (straight to the camera on a venue); null hides it.
export function TopBar({ fallback = '/', checkIn = '/check-in' }: { fallback?: Href; checkIn?: Href | null }) {
  return (
    <View style={styles.bar}>
      <BackButton fallback={fallback} />
      {checkIn ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.checkIn}
          testID="top-check-in"
          onPress={() => router.push(checkIn)}
          hitSlop={space.sm}
          style={styles.checkIn}
        >
          <View style={styles.dot} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: size.touch, marginLeft: -space.xs },
  // A small copy of the tab bar's record button.
  checkIn: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: color.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 12, height: 12, borderRadius: radius.full, backgroundColor: color.accent },
});
