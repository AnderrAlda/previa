import { StyleSheet, View } from 'react-native';
import { color, radius, space } from '../theme';
import { Text } from './Text';

// One big number and what it counts, e.g. 42 · "noches". Read as "42 noches".
export function StatTile({ value, label, accent = false }: { value: string | number; label: string; accent?: boolean }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${value} ${label}`}>
      <Text variant="display" tone={accent ? 'accent' : 'text'} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="label" tone="muted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: 96, backgroundColor: color.surface, borderRadius: radius.md, padding: space.md, gap: space.xs },
});
