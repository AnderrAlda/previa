import {
  AMBIENCES,
  CROWD_AGES,
  formatEuros,
  isEmptyVibeQuery,
  MUSIC_GENRES,
  type VibeHit,
  type VibeQuery,
} from '@previa/core';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AMBIENCE_LABEL, CROWD_AGE_LABEL, GENRE_LABEL, KIND_LABEL } from '../../check-in/labels';
import { useOwnProfile } from '../../data/queries';
import { useVenueHeat } from '../../data/heat';
import { useVibeSearch } from '../../data/search';
import { color, space } from '../../theme';
import { Chip, Heat, Screen, Text } from '../../ui';

const DRINK_CEILINGS = [500, 800, 1200] as const;

const toggle = <T,>(list: readonly T[] | undefined, item: T): T[] =>
  list?.includes(item) ? list.filter((x) => x !== item) : [...(list ?? []), item];

export default function BuscarScreen() {
  const city = useOwnProfile().data?.city;
  const [query, setQuery] = useState<VibeQuery>({});
  const results = useVibeSearch(city?.id, query);
  const heat = useVenueHeat(results.data?.map((hit) => hit.id) ?? []);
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

        <View style={styles.results} accessibilityLiveRegion="polite">
          {isEmptyVibeQuery(query) ? (
            <Text tone="muted">elige algo y te decimos dónde.</Text>
          ) : results.isError ? (
            <Text tone="muted">no hemos podido buscar. prueba otra vez.</Text>
          ) : !results.data ? (
            <Text tone="muted">…</Text>
          ) : results.data.length === 0 ? (
            <Text tone="muted">nada encaja. quita algún filtro.</Text>
          ) : (
            <>
              <Text variant="label" tone="muted">
                {results.data.length === 1 ? '1 sitio' : `${results.data.length} sitios`}
              </Text>
              {results.data.map((hit) => (
                <Hit key={hit.id} hit={hit} people={heat.data?.(hit.id)} />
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

function Hit({ hit, people }: { hit: VibeHit; people: number | undefined }) {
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
      style={styles.row}
    >
      <View style={styles.rowText}>
        <Text>{hit.name}</Text>
        <Text variant="label" tone="muted">
          {detail}
        </Text>
      </View>
      {hit.visibility === 'public' ? null : (
        <Feather name="lock" size={16} color={color.muted} accessibilityLabel="secreto" />
      )}
      {people === undefined ? null : <Heat people={people} compact />}
      <Text accessibilityLabel={`nota ${hit.avgScore}`}>{String(hit.avgScore).replace('.', ',')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.md, paddingBottom: space.xl },
  group: { gap: space.sm },
  chips: { gap: space.sm },
  results: { gap: space.sm },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  rowText: { flex: 1, gap: space.xs },
});
