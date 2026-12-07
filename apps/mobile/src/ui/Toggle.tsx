import { Pressable, StyleSheet, View } from 'react-native';
import { color, radius, space } from '../theme';
import { Text } from './Text';

type Props = { label: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean; testID?: string };

// A flat switch: the platform one draws a shadowed thumb and, on web, its own teal.
export function Toggle({ label, on, onChange, disabled = false, testID }: Props) {
  return (
    <Pressable
      testID={testID}
      role="switch"
      aria-label={label}
      aria-checked={on}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => onChange(!on)}
      style={styles.row}
    >
      <Text>{label}</Text>
      <View style={[styles.track, on && styles.trackOn]}>
        <View style={[styles.thumb, on && styles.thumbOn]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  track: {
    width: 44,
    height: 24,
    borderRadius: radius.full,
    backgroundColor: color.line,
    padding: 2,
    justifyContent: 'center',
  },
  trackOn: { backgroundColor: color.accent },
  thumb: { width: 20, height: 20, borderRadius: radius.full, backgroundColor: color.muted },
  thumbOn: { backgroundColor: color.text, marginLeft: space.lg - 4 },
});
