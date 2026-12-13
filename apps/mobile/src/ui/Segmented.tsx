import { Pressable, StyleSheet, View } from 'react-native';
import { color, radius, size, space } from '../theme';
import { Text } from './Text';

// Two to four mutually exclusive views of the same thing, e.g. noches / listas / sitios.
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, selected && styles.selected]}
          >
            <Text variant="small" tone={selected ? 'text' : 'muted'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', backgroundColor: color.surface, borderRadius: radius.md, padding: 2, gap: 2 },
  segment: {
    flex: 1,
    minHeight: size.touch - 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md - 2,
    paddingHorizontal: space.sm,
  },
  selected: { backgroundColor: color.raised },
});
