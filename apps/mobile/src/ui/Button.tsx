import { Pressable, StyleSheet } from 'react-native';
import { color, radius, space } from '../theme';
import { Text } from './Text';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'solid' | 'ghost';
  disabled?: boolean;
};

export function Button({ label, onPress, variant = 'solid', disabled = false }: Props) {
  const solid = variant === 'solid';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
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
