import { StyleSheet, View } from 'react-native';
import { t } from '@previa/core';
import type { VenueShot } from '../data/venues';
import { space } from '../theme';
import { PhotoCard } from '../ui';

// The three newest check-in photos: one big, two stacked beside it. One or two photos share the row.
// Decoration for the eye: the gallery below lists the same photos for a screen reader.
export function VenueMosaic({ shots }: { shots: readonly VenueShot[] }) {
  const [first, ...rest] = shots.slice(0, 3);
  if (!first) return null;
  const tile = (shot: VenueShot, aspect = 3 / 4) => (
    <PhotoCard key={shot.id} source={{ uri: shot.urls.front }} label={t.venue.photoBy(shot.username)} aspect={aspect} />
  );
  if (rest.length < 2) {
    return (
      <View style={styles.row} aria-hidden>
        {[first, ...rest].map((shot) => (
          <View key={shot.id} style={styles.half}>
            {tile(shot, rest.length === 0 ? 4 / 3 : 3 / 4)}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles.row} aria-hidden>
      <View style={styles.big}>{tile(first)}</View>
      <View style={styles.stack}>{rest.map((shot) => tile(shot))}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs },
  half: { flex: 1 },
  big: { flex: 2 },
  stack: { flex: 1, gap: space.xs, justifyContent: 'space-between' },
});
