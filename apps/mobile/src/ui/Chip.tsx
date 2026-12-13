import { Pressable, StyleSheet } from 'react-native';
import { color, radius, space } from '../theme';
import { Text } from './Text';

type Props = { label: string; chosen: boolean; onPress: () => void; multi?: boolean; disabled?: boolean };

export function Chip({ label, chosen, onPress, multi = false, disabled = false }: Props) {
  return (
    <Pressable
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: chosen, disabled }}
      // react-native-web drops accessibilityState.checked: say it on the DOM too.
      aria-checked={chosen}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, chosen && styles.chosen]}
    >
      <Text tone={chosen ? 'text' : 'muted'}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
    borderRadius: radius.sm,
  },
  chosen: { borderColor: color.text },
});
