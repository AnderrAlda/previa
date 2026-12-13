import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, radius, space } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

// A short confirmation at the bottom of the screen ("guardado en tu lista"), announced politely and
// gone after `duration` ms. Render it last inside the screen so it sits above the content.
export function Toast({
  message,
  icon = 'check',
  onHide,
  duration = 3000,
}: {
  message: string | null;
  icon?: IconName;
  onHide: () => void;
  duration?: number;
}) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!message || duration <= 0) return;
    const t = setTimeout(onHide, duration);
    return () => clearTimeout(t);
  }, [message, duration, onHide]);
  if (!message) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.toast, { bottom: insets.bottom + space.lg }]}
    >
      <Icon name={icon} size={16} />
      <Text variant="small" style={styles.text}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 4,
    borderRadius: radius.md,
    backgroundColor: color.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.faint,
  },
  text: { flex: 1 },
});
