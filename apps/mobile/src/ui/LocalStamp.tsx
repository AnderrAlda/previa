import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { color, radius, space } from '../theme';
import { Text } from './Text';

// The local badge: someone with 20+ nights out in that city. `label` is the whole copy, e.g. "local"
// next to a review or "local de madrid" on a profile.
export function LocalStamp({ label }: { label: string }) {
  return (
    <View style={styles.stamp} testID="local-badge" accessible accessibilityLabel={label}>
      <Feather name="home" size={12} color={color.text} />
      <Text variant="label">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stamp: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.text,
  },
});
