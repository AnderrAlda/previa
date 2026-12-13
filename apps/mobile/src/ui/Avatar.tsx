import { StyleSheet, View } from 'react-native';
import { color, radius, size as sizes, type as typeScale } from '../theme';
import { initials, pick } from './identity';
import { Text } from './Text';

type Size = keyof typeof sizes.avatar;
type Person = { id: string; name: string };

// No profile photos yet: initials on a colour that is stable per person. `out` adds the presence dot.
export function Avatar({ id, name, size = 'md', out = false }: Person & { size?: Size; out?: boolean }) {
  const d = sizes.avatar[size];
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={out ? `${name}, ha salido` : name}
      style={[styles.circle, { width: d, height: d, backgroundColor: pick(color.avatar, id) }]}
    >
      <Text style={[size === 'lg' ? typeScale.title : size === 'sm' ? typeScale.label : typeScale.body, styles.initials]}>
        {initials(name)}
      </Text>
      {out && <View style={[styles.dot, { width: d / 4 + 2, height: d / 4 + 2 }]} />}
    </View>
  );
}

// Overlapping avatars, then "+n" for the rest. Read as one sentence by screen readers.
export function AvatarStack({ people, max = 4, size = 'sm' }: { people: Person[]; max?: number; size?: Size }) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  const d = sizes.avatar[size];
  const label = people.map((p) => p.name).join(', ');
  return (
    <View style={styles.stack} accessible accessibilityLabel={label}>
      {shown.map((p, i) => (
        <View key={p.id} style={[styles.ring, i > 0 && { marginLeft: -d / 3 }]}>
          <Avatar {...p} size={size} />
        </View>
      ))}
      {rest > 0 && (
        <Text variant="label" tone="muted" style={styles.rest}>
          +{rest}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  initials: { color: color.text },
  dot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    borderRadius: radius.full,
    backgroundColor: color.accent,
    borderWidth: 2,
    borderColor: color.bg,
  },
  stack: { flexDirection: 'row', alignItems: 'center' },
  ring: { borderRadius: radius.full, borderWidth: 2, borderColor: color.bg },
  rest: { marginLeft: 6 },
});
