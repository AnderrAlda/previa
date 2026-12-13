import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet } from 'react-native';
import { color, radius, space } from '../theme';
import { Text } from './Text';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'solid' | 'ghost';
  disabled?: boolean;
  // When several buttons share a label ("seguir"), say what each one acts on.
  accessibilityLabel?: string;
};

export function Button({ label, onPress, variant = 'solid', disabled = false, accessibilityLabel }: Props) {
  const solid = variant === 'solid';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        // A light tap confirms the press on the phone; the web has no haptics.
        if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        solid && styles.solid,
        (pressed || disabled) && styles.dim,
      ]}
    >
      <Text variant="body" style={{ color: solid ? color.bg : color.muted }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: space.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  solid: { backgroundColor: color.text },
  dim: { opacity: 0.5 },
});
