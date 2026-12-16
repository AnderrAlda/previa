import { CROWD_AGES, DOOR_EASES, DRESS_CODES, formatEuros, NIGHT_AXIS, nightSpan, t, type VenueVibe } from '@previa/core';
import { StyleSheet, View } from 'react-native';
import {
  AMBIENCE_LABEL,
  CROWD_AGE_LABEL,
  DOOR_EASE_LABEL,
  DRESS_CODE_LABEL,
  GENRE_LABEL,
  hourLabel,
} from '../check-in/labels';
import { color, radius, space } from '../theme';
import { Badge, Card, Text } from '../ui';

const MAX_GENRES = 3;
const MIN_SPAN = 0.03;

// The venue's vibe at a glance: music and ambience as tags, who and how as meters, the hours as a
// bar across the night and the prices as tiles. Each block reads as one sentence to a screen reader.
export function VibeCard({ vibe }: { vibe: VenueVibe }) {
  const entry = vibe.medianEntryCents === 0 ? t.venue.free : formatEuros(vibe.medianEntryCents);
  return (
    <Card>
      <View style={styles.tags}>
        {vibe.genres.slice(0, MAX_GENRES).map((g) => (
          <Badge key={g} label={GENRE_LABEL[g]} />
        ))}
        <Badge label={AMBIENCE_LABEL[vibe.ambience]} tone="solid" />
      </View>
      <Meter title={t.venue.crowd} value={CROWD_AGE_LABEL[vibe.crowdAge]} steps={CROWD_AGES.length} at={CROWD_AGES.indexOf(vibe.crowdAge)} />
      <Meter title={t.venue.door} value={DOOR_EASE_LABEL[vibe.doorEase]} steps={DOOR_EASES.length} at={DOOR_EASES.indexOf(vibe.doorEase)} fill />
      <Meter title={t.venue.dress} value={DRESS_CODE_LABEL[vibe.dressCode]} steps={DRESS_CODES.length} at={DRESS_CODES.indexOf(vibe.dressCode)} fill />
      <NightBar fills={vibe.fillsAtHour} empties={vibe.emptiesAtHour} />
      <View style={styles.prices}>
        <Price label={t.venue.drink} value={formatEuros(vibe.medianDrinkCents)} />
        <Price label={t.venue.beer} value={formatEuros(vibe.medianBeerCents)} />
        <Price label={t.venue.entry} value={entry} />
      </View>
    </Card>
  );
}

// A row of segments: `fill` lights every step up to `at` (how hard the door is), otherwise only `at`
// is lit (where the crowd's age sits).
function Meter({ title, value, steps, at, fill = false }: { title: string; value: string; steps: number; at: number; fill?: boolean }) {
  return (
    <View style={styles.meter} accessible accessibilityLabel={`${title}: ${value}`}>
      <View style={styles.meterHead}>
        <Text variant="label" tone="muted">
          {title}
        </Text>
        <Text variant="small">{value}</Text>
      </View>
      <View style={styles.segments}>
        {Array.from({ length: steps }, (_, i) => (
          <View key={i} style={[styles.segment, (fill ? i <= at : i === at) && styles.lit]} />
        ))}
      </View>
    </View>
  );
}

function NightBar({ fills, empties }: { fills: number; empties: number }) {
  const { start, end } = nightSpan(fills, empties);
  // At least a sliver, kept inside the track even when the span sits at the very end.
  const width = Math.max(end - start, MIN_SPAN);
  const left = Math.min(start, 1 - width);
  const said = t.venue.fillsEmpties(hourLabel(fills), hourLabel(empties));
  return (
    <View style={styles.meter} accessible accessibilityLabel={said}>
      <View style={styles.meterHead}>
        <Text variant="label" tone="muted">
          {t.venue.schedule}
        </Text>
        <Text variant="small">
          {hourLabel(fills)} – {hourLabel(empties)}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.span, { left: `${left * 100}%`, width: `${width * 100}%` }]} />
      </View>
      <View style={styles.axis}>
        {[NIGHT_AXIS.from, NIGHT_AXIS.to].map((h) => (
          <Text key={h} variant="label" tone="muted">
            {hourLabel(h)}
          </Text>
        ))}
      </View>
    </View>
  );
}

function Price({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.price} accessible accessibilityLabel={`${label} ${value}`}>
      <Text variant="headline" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="label" tone="muted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  meter: { gap: space.xs },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm },
  segments: { flexDirection: 'row', gap: 2 },
  segment: { flex: 1, height: 6, borderRadius: radius.sm, backgroundColor: color.raised },
  lit: { backgroundColor: color.text },
  track: { height: 6, borderRadius: radius.sm, backgroundColor: color.raised, overflow: 'hidden' },
  span: { position: 'absolute', top: 0, bottom: 0, backgroundColor: color.text },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  prices: { flexDirection: 'row', gap: space.sm },
  price: { flex: 1, backgroundColor: color.raised, borderRadius: radius.md, padding: space.sm, gap: 2 },
});
