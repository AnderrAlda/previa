import { closeBy, heatLevel, mapFrame, spreadLabels, type LatLng, type MapZone, type Venue, type VenueId } from '@previa/core';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KIND_LABEL } from '../check-in/labels';
import { color, radius, size, space } from '../theme';
import { Card, Heat, Icon, Text } from '../ui';

// Width / height of the map: a phone-shaped window on the city.
const ASPECT = 3 / 4;
const GRID = [1, 2, 3, 4, 5];
const LABEL_WIDTH = 120;
// A name's pill: the label line (16) with a little room above and below.
const LABEL_HEIGHT = 20;
// About how wide a name prints in the label type (12 px, letter-spaced), padding included.
const labelWidth = (name: string) => Math.min(name.length * 8 + 2 * space.sm, LABEL_WIDTH);

export type MapVenue = Pick<Venue, 'id' | 'name' | 'kind' | 'visibility'> & { at: LatLng };

// The city at night: neighbourhoods as faint names, venues as dots that glow with the thermometer.
// No tiles and no third-party map: nobody else learns where the viewer is looking. Tapping a dot opens
// its card underneath; the card opens the venue.
export function VenueMap({
  venues,
  zones,
  people,
}: {
  venues: readonly MapVenue[];
  zones: readonly MapZone[];
  people: (id: VenueId) => number;
}) {
  const [chosenId, setChosenId] = useState<VenueId | null>(null);
  const [width, setWidth] = useState(0);
  const at = mapFrame([...venues.map((v) => v.at), ...zones.map((z) => z.at)], ASPECT);
  const dots = drawOrder(venues, people, chosenId);
  // Dots overlap in a busy street: the card lists every venue under the finger, the tapped one first.
  const height = width / ASPECT;
  const placed = at && width > 0 ? dots.map((d) => ({ ...d, x: at(d.venue.at).x * width, y: at(d.venue.at).y * height })) : [];
  const chosen = closeBy(
    placed,
    placed.findIndex((d) => d.venue.id === chosenId),
    size.touch,
  ).map((d) => d.venue);
  // A name near the edge slides in rather than getting cut; names close together stack instead of
  // printing over each other.
  const lefts = at ? zones.map((z) => Math.min(Math.max(at(z.at).x * width - LABEL_WIDTH / 2, 0), width - LABEL_WIDTH)) : [];
  const tops = at
    ? spreadLabels(
        zones.map((z, i) => ({ x: lefts[i]! + LABEL_WIDTH / 2, y: at(z.at).y * height, width: labelWidth(z.name) })),
        LABEL_HEIGHT,
      )
    : [];
  // Dots come quiet first, then busy, then the chosen one: the names go between quiet and busy.
  const split = dots.findIndex((d) => d.heat.level > 0 || d.venue.id === chosenId);
  const quiet = split < 0 ? dots : dots.slice(0, split);
  const loud = split < 0 ? [] : dots.slice(split);
  const pin = ({ venue: v, heat }: (typeof dots)[number]) => {
    const p = at!(v.at);
    const dot = 8 + heat.level * 3;
    const on = v.id === chosenId;
    return (
      <Pressable
        key={v.id}
        testID={`pin-${v.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${v.name}, ${heat.label}`}
        onPress={() => setChosenId(on ? null : v.id)}
        style={[styles.pin, { left: `${p.x * 100}%`, top: `${p.y * 100}%` }]}
      >
        {heat.level > 0 ? (
          <View style={[styles.glow, { width: dot * 2.5, height: dot * 2.5, opacity: 0.15 + heat.level * 0.08 }]} />
        ) : null}
        <View
          style={[
            styles.dot,
            { width: dot, height: dot },
            heat.level > 0 ? styles.hot : styles.cold,
            on && styles.chosen,
          ]}
        />
      </Pressable>
    );
  };
  // A filter can take the chosen venue off the map: forget it, so it does not pop back later.
  const gone = chosenId !== null && !venues.some((v) => v.id === chosenId);
  useEffect(() => {
    if (gone) setChosenId(null);
  }, [gone]);

  return (
    <View style={styles.wrap}>
      <View
        style={styles.map}
        testID="venue-map"
        accessibilityLabel="mapa de sitios"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {GRID.map((i) => (
          <View key={`h${i}`} style={[styles.lineH, { top: `${(i * 100) / 6}%` }]} />
        ))}
        {GRID.slice(0, 3).map((i) => (
          <View key={`v${i}`} style={[styles.lineV, { left: `${i * 25}%` }]} />
        ))}
        {at ? quiet.map(pin) : null}
        {/* Names sit on a veil over the quiet dots, which fade under them; busy and chosen dots stay on top. */}
        {at && width > 0
          ? zones.map((z, i) => (
              <View
                key={z.id}
                style={[styles.zone, { left: lefts[i], top: tops[i]! - LABEL_HEIGHT / 2 }]}
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Text variant="label" tone="muted" numberOfLines={1} style={styles.zoneName}>
                  {z.name}
                </Text>
              </View>
            ))
          : null}
        {at ? loud.map(pin) : null}
        {venues.length === 0 ? (
          <View style={styles.empty}>
            <Text tone="muted">ningún sitio en el mapa.</Text>
          </View>
        ) : null}
      </View>
      {chosen.length > 0 ? (
        chosen.map((v) => <VenueCard key={v.id} venue={v} people={people(v.id)} />)
      ) : (
        <Text variant="label" tone="muted">
          toca un punto para ver el sitio.
        </Text>
      )}
    </View>
  );
}

function VenueCard({ venue, people }: { venue: MapVenue; people: number }) {
  return (
    <Card label={`abrir ${venue.name}`} onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id } })}>
      <View style={styles.cardTop}>
        <Text variant="headline" numberOfLines={1} style={styles.name}>
          {venue.name}
        </Text>
        {venue.visibility === 'public' ? null : <Icon name="secret" size={16} tone="muted" label="secreto" />}
        <Icon name="forward" size={16} tone="muted" />
      </View>
      <Text variant="label" tone="muted">
        {KIND_LABEL[venue.kind]}
      </Text>
      <Heat people={people} />
    </Card>
  );
}

// Later dots sit on top where they overlap: the busiest last, and the chosen one above everything.
function drawOrder(venues: readonly MapVenue[], people: (id: VenueId) => number, chosenId: VenueId | null) {
  const rank = (v: MapVenue, level: number) => (v.id === chosenId ? Infinity : level);
  return venues
    .map((venue) => ({ venue, heat: heatLevel(people(venue.id)) }))
    .sort((a, b) => rank(a.venue, a.heat.level) - rank(b.venue, b.heat.level));
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  map: {
    aspectRatio: ASPECT,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  lineH: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: color.line },
  lineV: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: color.line },
  zone: { position: 'absolute', width: LABEL_WIDTH, height: LABEL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  zoneName: {
    letterSpacing: 1,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: color.veil,
    overflow: 'hidden',
  },
  pin: {
    position: 'absolute',
    width: size.touch,
    height: size.touch,
    marginLeft: -size.touch / 2,
    marginTop: -size.touch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: { position: 'absolute', borderRadius: radius.full, backgroundColor: color.accent },
  dot: { borderRadius: radius.full },
  hot: { backgroundColor: color.accent },
  cold: { backgroundColor: color.muted },
  chosen: { borderWidth: 2, borderColor: color.text },
  empty: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flexShrink: 1 },
});
