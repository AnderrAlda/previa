import { nightYears, profileStats, type StatsNight } from '@previa/core';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { GENRE_LABEL } from '../check-in/labels';
import { useDiary } from '../data/nights';
import { space } from '../theme';
import { Button, Text } from '../ui';

// Your numbers on Tú, once the diary is in and has a night; the diary section already says when
// it fails or is empty.
export function ProfileStats() {
  const diary = useDiary();
  if (!diary.data?.length) return null;
  const year = nightYears(diary.data)[0];
  return (
    <>
      <Stats diary={diary.data} />
      {year ? <Button variant="ghost" label={`tu año de noche · ${year}`} onPress={() => router.push(`/year/${year}`)} /> : null}
    </>
  );
}

// Worked out from your own diary: nights, venues, the one you repeat, the genre of your notes and
// when you usually turn up.
export function Stats({ diary }: { diary: readonly StatsNight[] }) {
  const s = profileStats(diary);
  const rows: [id: string, label: string, value: string][] = [
    ['nights', 'noches', String(s.nights)],
    ['venues', 'sitios distintos', String(s.venues)],
    ['top-venue', 'el que más repites', s.topVenue ? `${s.topVenue.name} · ${s.topVenue.nights} noches` : 'ninguno todavía'],
    ['top-genre', 'lo que más escuchas', s.topGenre ? GENRE_LABEL[s.topGenre] : 'sin notas todavía'],
    ['arrival', 'llegas de media a las', s.arrival ?? '—'],
  ];
  return (
    <View style={styles.section} testID="stats">
      <Text variant="stamp" tone="muted" accessibilityRole="header">
        tus números
      </Text>
      {rows.map(([id, label, value]) => (
        <View key={id} style={styles.row} testID={`stat-${id}`} accessible accessibilityLabel={`${label}: ${value}`}>
          <Text variant="label" tone="muted">
            {label}
          </Text>
          <Text style={styles.value}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  value: { flexShrink: 1, textAlign: 'right' },
});
