import { parseItemNote, rankVenues, type ListProblem, type Venue } from '@previa/core';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { KIND_LABEL } from '../../../check-in/labels';
import { ListFailure, useAddItem, useList } from '../../../data/lists';
import { useOwnProfile } from '../../../data/queries';
import { useCityVenues } from '../../../data/venues';
import { useHere } from '../../../lib/location';
import { problemMessage } from '../../../lists/labels';
import { color, space } from '../../../theme';
import { Button, Screen, Text, TextField } from '../../../ui';
import type { ListId } from '@previa/core';

export default function AddToListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = useList(id);
  const city = useOwnProfile().data?.city;
  const venues = useCityVenues(city?.id);
  const here = useHere();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Venue | null>(null);
  const ranked = useMemo(() => rankVenues(venues.data ?? [], { here, query }), [venues.data, here, query]);

  return (
    <Screen edges={['top', 'bottom']}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={space.md}>
        <Text tone="muted">atrás</Text>
      </Pressable>
      <Text variant="title">añadir sitio</Text>
      {!list.data || !venues.data ? (
        <Text tone="muted">{list.isError || venues.isError ? 'no hemos podido traer los sitios.' : '…'}</Text>
      ) : picked ? (
        <PickedVenue listId={list.data.id} position={list.data.items.length + 1} venue={picked} onCancel={() => setPicked(null)} />
      ) : (
        <>
          <TextField
            testID="venue-search"
            value={query}
            onChangeText={setQuery}
            placeholder="busca el sitio"
            autoCorrect={false}
          />
          <FlatList
            data={ranked}
            keyExtractor={(item) => item.venue.id}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text tone="muted">{query.trim() ? 'ese sitio no está.' : 'aún no hay sitios en tu ciudad.'}</Text>}
            renderItem={({ item: { venue } }) => (
              <Pressable
                accessibilityRole="button"
                testID={`venue-${venue.id}`}
                onPress={() => setPicked(venue)}
                style={styles.row}
              >
                <View style={styles.rowText}>
                  <Text>{venue.name}</Text>
                  <Text variant="label" tone="muted">
                    {KIND_LABEL[venue.kind]}
                  </Text>
                </View>
                {venue.visibility === 'public' ? null : (
                  <Feather name="lock" size={16} color={color.muted} accessibilityLabel="secreto" />
                )}
              </Pressable>
            )}
          />
        </>
      )}
    </Screen>
  );
}

function PickedVenue({ listId, position, venue, onCancel }: { listId: ListId; position: number; venue: Venue; onCancel: () => void }) {
  const add = useAddItem(listId);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<ListProblem | null>(null);

  async function submit() {
    const parsed = parseItemNote(note);
    if (!parsed.ok) return setProblem(parsed.problem);
    setProblem(null);
    try {
      await add.mutateAsync({ venueId: venue.id, position, note: parsed.value });
      router.back();
    } catch (e) {
      setProblem(e instanceof ListFailure ? e.problem : { kind: 'unknown' });
    }
  }

  return (
    <View style={styles.picked}>
      <Text>{venue.name}</Text>
      <TextField testID="item-note" value={note} onChangeText={setNote} placeholder="una nota (opcional)" maxLength={280} />
      <Button label="añadir" onPress={() => void submit()} disabled={add.isPending} />
      <Button variant="ghost" label="elegir otro" onPress={onCancel} />
      {problem ? <Text tone="accent">{problemMessage(problem)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  picked: { gap: space.md },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  rowText: { flex: 1, gap: space.xs, paddingVertical: space.sm },
});
