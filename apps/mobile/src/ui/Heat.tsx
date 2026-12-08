import { HEAT_LEVELS, heatLevel } from '@previa/core';
import { StyleSheet, View } from 'react-native';
import { color, radius, space } from '../theme';
import { Text } from './Text';

const BARS = HEAT_LEVELS.slice(1);

// The thermometer: one bar per level above empty, lit up to the venue's level, and the level's name.
// `compact` drops the name, for a result row.
export function Heat({ checkins, compact = false }: { checkins: number; compact?: boolean }) {
  const { level, label } = heatLevel(checkins);
  return (
    <View style={styles.heat} testID="heat" accessible accessibilityLabel={`termómetro: ${label}`}>
      <View style={styles.bars}>
        {BARS.map((bar, i) => (
          <View key={bar.label} style={[styles.bar, { height: 6 + i * 3 }, i < level ? styles.lit : null]} />
        ))}
      </View>
      {compact ? null : (
        <Text variant="label" tone={level === 0 ? 'muted' : 'text'}>
          {label}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heat: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.sm },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { width: 4, borderRadius: radius.sm, backgroundColor: color.line },
  lit: { backgroundColor: color.text },
});
