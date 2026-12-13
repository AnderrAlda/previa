import {
  AMBIENCES,
  CROWD_AGES,
  formatEuros,
  isEmptyVibeQuery,
  MUSIC_GENRES,
  type VibeHit,
  type VibeQuery,
} from '@previa/core';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AMBIENCE_LABEL, CROWD_AGE_LABEL, GENRE_LABEL, KIND_LABEL } from '../../check-in/labels';
import { useOwnProfile } from '../../data/queries';
import { useVenueHeat } from '../../data/heat';
import { useVenueCovers, useVibeSearch } from '../../data/search';
import { color, radius, space } from '../../theme';
import { Button, Chip, Heat, Icon, Screen, Skeleton, Text } from '../../ui';

const DRINK_CEILINGS = [500, 800, 1200] as const;
const SUGGESTIONS = 5;
const HIT_HEIGHT = 96;

const toggle = <T,>(list: readonly T[] | undefined, item: T): T[] =>
  list?.includes(item) ? list.filter((x) => x !== item) : [...(list ?? []), item];

export default function BuscarScreen() {
  const city = useOwnProfile().data?.city;
  const [query, setQuery] = useState<VibeQuery>({});
  const results = useVibeSearch(city?.id, query);
  const empty = isEmptyVibeQuery(query);
  // With nothing chosen, the best-rated venues of the city stand in as suggestions.
  const hits = empty ? results.data?.slice(0, SUGGESTIONS) : results.data;
  const ids = hits?.map((hit) => hit.id) ?? [];
  const heat = useVenueHeat(ids);
  const covers = useVenueCovers(ids);
  const set = (patch: Partial<VibeQuery>) => setQuery((q) => ({ ...q, ...patch }));

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text variant="title">buscar</Text>
        <Text tone="muted">{city ? `qué te apetece esta noche en ${city.name}.` : '…'}</Text>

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
            <Text tone="muted">elige algo y te decimos dónde.</Text>
          ) : (
            <View style={styles.count}>
              <Text variant="label" tone="muted" accessibilityLiveRegion="polite">
                {!hits ? '…' : hits.length === 1 ? '1 sitio' : `${hits.length} sitios`}
              </Text>
              <Button variant="ghost" label="quitar filtros" onPress={() => setQuery({})} />
            </View>
          )}
          {results.isError ? null : !hits ? (
            <Skeleton height={HIT_HEIGHT} />
          ) : hits.length === 0 ? (
            empty ? null : <Text tone="muted">nada encaja. quita algún filtro.</Text>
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
    <Pressable
      accessibilityRole="button"
      testID={`hit-${hit.id}`}
      onPress={() => router.push({ pathname: '/venue/[id]', params: { id: hit.id } })}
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
            {hit.name}
          </Text>
          {hit.visibility === 'public' ? null : <Icon name="secret" size={16} tone="muted" label="secreto" />}
        </View>
        <Text variant="label" tone="muted" numberOfLines={2}>
          {detail}
        </Text>
        <View style={styles.hitBottom}>
          <Text accessibilityLabel={`nota ${hit.avgScore}`}>{String(hit.avgScore).replace('.', ',')}</Text>
          {people === undefined ? null : <Heat people={people} />}
        </View>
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
