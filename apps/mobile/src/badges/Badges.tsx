import { Feather } from '@expo/vector-icons';
import { badgeBoard, BADGES, type Badge, type BadgeNight } from '@previa/core';
import { StyleSheet, View } from 'react-native';
import { useDiary } from '../data/nights';
import { color, radius, space } from '../theme';
import { Text } from '../ui';

// Your badges on Tú, once the diary is in; the diary section already says when it fails.
export function ProfileBadges() {
  const diary = useDiary();
  return diary.data ? <Badges diary={diary.data} /> : null;
}

// The profile's badges, worked out from your own diary: earned first, then the ones still locked
// with how to get them.
export function Badges({ diary }: { diary: readonly BadgeNight[] }) {
  const { earned, locked } = badgeBoard(diary);
  return (
    <View style={styles.section} testID="badges">
      <Text variant="stamp" tone="muted" accessibilityRole="header">
        insignias · {earned.length}/{BADGES.length}
      </Text>
      {earned.map((b) => (
        <BadgeRow key={b.id} badge={b} earned />
      ))}
      {locked.map((b) => (
        <BadgeRow key={b.id} badge={b} earned={false} />
      ))}
    </View>
  );
}

function BadgeRow({ badge, earned }: { badge: Badge; earned: boolean }) {
  return (
    <View
      style={styles.row}
      testID={`badge-${badge.id}`}
      accessible
      accessibilityLabel={
        earned ? `insignia ganada: ${badge.title}` : `insignia bloqueada: ${badge.title}. ${badge.hint}`
      }
    >
      <View style={[styles.icon, earned ? styles.earned : styles.locked]}>
        <Feather name={earned ? 'award' : 'lock'} size={14} color={earned ? color.text : color.muted} />
      </View>
      <View style={styles.copy}>
        <Text tone={earned ? 'text' : 'muted'}>{badge.title}</Text>
        {earned ? null : (
          <Text variant="label" tone="muted">
            {badge.hint}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  icon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  earned: { borderColor: color.text },
  locked: { borderColor: color.muted, borderStyle: 'dashed' },
  copy: { flex: 1, gap: 2 },
});
