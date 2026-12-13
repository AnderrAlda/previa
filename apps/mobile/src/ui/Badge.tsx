import { StyleSheet, View } from 'react-native';
import { color, radius, space } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

// A short status word: "nuevo", "secreto", "local". `accent` is the one loud badge on a screen.
export function Badge({ label, icon, tone = 'outline' }: { label: string; icon?: IconName; tone?: 'outline' | 'solid' | 'accent' }) {
  const filled = tone !== 'outline';
  return (
    <View style={[styles.badge, tone === 'solid' && styles.solid, tone === 'accent' && styles.accent]}>
      {icon && <Icon name={icon} size={12} tone={filled ? 'bg' : 'text'} />}
      <Text variant="label" style={filled && styles.onFill}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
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
  solid: { backgroundColor: color.text },
  accent: { backgroundColor: color.accent, borderColor: color.accent },
  onFill: { color: color.bg },
});
