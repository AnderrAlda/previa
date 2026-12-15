import {
  AMBIENCES,
  CROWD_AGES,
  formatEuros,
  isEmptyVibeQuery,
  MUSIC_GENRES,
  type CityId,
  type CityPick,
  type VibeHit,
  type VibeQuery,
} from '@previa/core';
import { router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AMBIENCE_LABEL, CROWD_AGE_LABEL, GENRE_LABEL, KIND_LABEL } from '../../check-in/labels';
import { useOwnProfile } from '../../data/queries';
import { useVenueHeat } from '../../data/heat';
import { useCityPicks, useCityZones, useVenueCovers, useVibeSearch } from '../../data/search';
import { useCityVenues } from '../../data/venues';
import { VenueMap, type MapVenue } from '../../search/VenueMap';
import { color, radius, space } from '../../theme';
import { Button, Chip, Heat, Icon, Screen, Segmented, Skeleton, Text } from '../../ui';

const DRINK_CEILINGS = [500, 800, 1200] as const;
const SUGGESTIONS = 5;
const HIT_HEIGHT = 96;
const MAP_SKELETON = 440;
const VIEWS = [
  { value: 'lista', label: 'lista' },
  { value: 'mapa', label: 'mapa' },
] as const;
type ViewMode = (typeof VIEWS)[number]['value'];

const toggle = <T,>(list: readonly T[] | undefined, item: T): T[] =>
  list?.includes(item) ? list.filter((x) => x !== item) : [...(list ?? []), item];

export default function BuscarScreen() {
  const city = useOwnProfile().data?.city;
  const [query, setQuery] = useState<VibeQuery>({});
  const [view, setView] = useState<ViewMode>('lista');
  const results = useVibeSearch(city?.id, query);
  const empty = isEmptyVibeQuery(query);
  // With nothing chosen, the best-rated venues of the city stand in as suggestions.
  const hits = empty ? results.data?.slice(0, SUGGESTIONS) : results.data;
  // A city with no ratings yet still has venues: propose them instead of an empty screen.
  const unrated = empty && view === 'lista' && hits?.length === 0;
  const picks = useCityPicks(unrated ? city?.id : undefined);
  const mapped = useMapVenues(city?.id, empty ? null : results.data, view === 'mapa');
  const zones = useCityZones(view === 'mapa' ? city?.id : undefined);
  const ids =
    view === 'mapa'
      ? (mapped.data?.map((v) => v.id) ?? [])
      : unrated
        ? (picks.data?.map((p) => p.id) ?? [])
        : (hits?.map((hit) => hit.id) ?? []);
  const heat = useVenueHeat(ids);
  const covers = useVenueCovers(view === 'mapa' ? [] : ids);
  const set = (patch: Partial<VibeQuery>) => setQuery((q) => ({ ...q, ...patch }));

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text variant="title">buscar</Text>
        <Text tone="muted">{city ? `qué te apetece esta noche en ${city.name}.` : '…'}</Text>
        <Segmented label="ver como" options={VIEWS} value={view} onChange={setView} />

        <Group title="música">
          {MUSIC_GENRES.map((g) => (
            <Chip
              key={g}
              multi
              label={GENRE_LABEL[g]}
              chosen={query.music?.includes(g) ?? false}
              onPress={() => set({ music: toggle(query.music, g) })}
            />
          ))}
        </Group>
        <Group title="ambiente">
          {AMBIENCES.map((a) => (
            <Chip
              key={a}
              label={AMBIENCE_LABEL[a]}
              chosen={query.ambience === a}
              onPress={() => set({ ambience: query.ambience === a ? undefined : a })}
            />
          ))}
        </Group>
        <Group title="precio">
          <Chip
            multi
            label="entrada gratis"
            chosen={query.freeEntry === true}
            onPress={() => set({ freeEntry: !query.freeEntry })}
          />
          {DRINK_CEILINGS.map((c) => (
            <Chip
              key={c}
              label={`copa hasta ${formatEuros(c)}`}
              chosen={query.maxDrinkCents === c}
              onPress={() => set({ maxDrinkCents: query.maxDrinkCents === c ? undefined : c })}
            />
          ))}
        </Group>
        <Group title="edad">
          {CROWD_AGES.map((a) => (
            <Chip
              key={a}
              multi
              label={CROWD_AGE_LABEL[a]}
              chosen={query.crowdAge?.includes(a) ?? false}
              onPress={() => set({ crowdAge: toggle(query.crowdAge, a) })}
            />
          ))}
        </Group>

        <View style={styles.results}>
          {/* Only the count is announced; the cards themselves are read when reached. */}
          {results.isError ? (
            <View style={styles.count}>
              <Text tone="muted" accessibilityLiveRegion="polite">
                no hemos podido buscar.
              </Text>
              <Button variant="ghost" label="reintentar" onPress={() => void results.refetch()} />
            </View>
          ) : empty ? (
            view === 'mapa' ? null : <Text tone="muted">elige algo y te decimos dónde.</Text>
          ) : (
            <View style={styles.count}>
              <Text variant="label" tone="muted" accessibilityLiveRegion="polite">
                {!hits ? '…' : hits.length === 1 ? '1 sitio' : `${hits.length} sitios`}
              </Text>
              <Button variant="ghost" label="quitar filtros" onPress={() => setQuery({})} />
            </View>
          )}
          {view === 'mapa' ? (
            results.isError && !empty ? null : mapped.isError ? (
              <View style={styles.count}>
                <Text tone="muted" accessibilityLiveRegion="polite">
                  no hemos podido cargar el mapa.
                </Text>
                <Button variant="ghost" label="reintentar" onPress={() => void mapped.refetch()} />
              </View>
            ) : mapped.data ? (
              <VenueMap venues={mapped.data} zones={zones.data ?? []} people={(id) => heat.data?.(id) ?? 0} />
            ) : (
              <Skeleton height={MAP_SKELETON} />
            )
          ) : results.isError ? null : !hits ? (
            <Skeleton height={HIT_HEIGHT} />
          ) : unrated ? (
            picks.isError ? (
              <View style={styles.count}>
                <Text tone="muted" accessibilityLiveRegion="polite">
                  no hemos podido cargar los sitios.
                </Text>
                <Button variant="ghost" label="reintentar" onPress={() => void picks.refetch()} />
              </View>
            ) : !picks.data ? (
              <Skeleton height={HIT_HEIGHT} />
            ) : picks.data.length === 0 ? (
              <Text tone="muted">{`aún no hay sitios en ${city?.name}.`}</Text>
            ) : (
              <>
                <Text variant="stamp" tone="muted" accessibilityRole="header">
                  {`sitios de ${city?.name}`}
                </Text>
                {picks.data.map((pick) => (
                  <PickCard key={pick.id} pick={pick} cover={covers.data?.get(pick.id)} />
                ))}
              </>
            )
          ) : hits.length === 0 ? (
            <Text tone="muted">nada encaja. quita algún filtro.</Text>
          ) : (
            <>
              {empty && city ? (
                <Text variant="stamp" tone="muted" accessibilityRole="header">
                  {`lo mejor de ${city.name}`}
                </Text>
              ) : null}
              {hits.map((hit) => (
                <Hit key={hit.id} hit={hit} people={heat.data?.(hit.id)} cover={covers.data?.get(hit.id)} />
              ))}
            </>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

// Every venue of the city the viewer can see (venues RLS hides the secrets of people they don't follow),
// narrowed to the hits once a filter is on (null: no filter). A venue without coordinates has no place.
function useMapVenues(
  cityId: CityId | undefined,
  hits: readonly VibeHit[] | null | undefined,
  enabled: boolean,
) {
  const venues = useCityVenues(enabled ? cityId : undefined);
  // While a new filter is asked, the map keeps the dots it has instead of blinking out.
  const last = useRef<MapVenue[] | undefined>(undefined);
  const matching = hits ? new Set(hits.map((h) => h.id)) : null;
  if (venues.data && hits !== undefined) {
    last.current = venues.data.flatMap((v) =>
      v.at && (!matching || matching.has(v.id)) ? [{ ...v, at: v.at }] : [],
    );
  }
  return { data: venues.data ? last.current : undefined, isError: venues.isError, refetch: venues.refetch };
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text variant="label" tone="muted" accessibilityRole="header">
        {title}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {children}
      </ScrollView>
    </View>
  );
}

function Hit({ hit, people, cover }: { hit: VibeHit; people: number | undefined; cover: string | undefined }) {
  const entry = hit.prices.entryCents === 0 ? 'entrada gratis' : `entrada ${formatEuros(hit.prices.entryCents)}`;
  const detail = [
    KIND_LABEL[hit.kind],
    hit.genres
      .slice(0, 2)
      .map((g) => GENRE_LABEL[g])
      .join(', '),
    entry,
    `copa ${formatEuros(hit.prices.drinkCents)}`,
  ].join(' · ');
  return (
    <VenueCard venue={hit} cover={cover} detail={detail}>
      <View style={styles.hitBottom}>
        <Text accessibilityLabel={`nota ${hit.avgScore}`}>{String(hit.avgScore).replace('.', ',')}</Text>
        {people === undefined ? null : <Heat people={people} />}
      </View>
    </VenueCard>
  );
}

function PickCard({ pick, cover }: { pick: CityPick; cover: string | undefined }) {
  const seen = pick.checkins === 0 ? 'aún sin notas' : pick.checkins === 1 ? '1 visita' : `${pick.checkins} visitas`;
  return <VenueCard venue={pick} cover={cover} detail={`${KIND_LABEL[pick.kind]} · ${seen}`} />;
}

function VenueCard({
  venue,
  cover,
  detail,
  children,
}: {
  venue: Pick<VibeHit, 'id' | 'name' | 'visibility'>;
  cover: string | undefined;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      testID={`hit-${venue.id}`}
      onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id } })}
      style={({ pressed }) => [styles.hit, pressed && styles.pressed]}
    >
      <View style={styles.thumb}>
        {cover ? (
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false} />
        ) : null}
      </View>
      <View style={styles.hitText}>
        <View style={styles.hitTop}>
          <Text variant="headline" numberOfLines={1} style={styles.name}>
            {venue.name}
          </Text>
          {venue.visibility === 'public' ? null : <Icon name="secret" size={16} tone="muted" label="secreto" />}
        </View>
        <Text variant="label" tone="muted" numberOfLines={2}>
          {detail}
        </Text>
        {children}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.md, paddingBottom: space.xl },
  group: { gap: space.sm },
  chips: { gap: space.sm },
  results: { gap: space.sm },
  count: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hit: {
    minHeight: HIT_HEIGHT,
    flexDirection: 'row',
    gap: space.md,
    padding: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  pressed: { backgroundColor: color.raised },
  thumb: { width: 60, aspectRatio: 3 / 4, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: color.raised },
  hitText: { flex: 1, gap: space.xs, justifyContent: 'center' },
  hitTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flexShrink: 1 },
  hitBottom: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
