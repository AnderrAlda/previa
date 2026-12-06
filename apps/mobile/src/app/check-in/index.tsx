import { offersCreate, rankVenues, type RankedVenue } from '@previa/core';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KIND_LABEL, formatDistance } from '../../check-in/labels';
import { useOwnProfile } from '../../data/queries';
import { useCityVenues } from '../../data/venues';
import { useHere } from '../../lib/location';
import { color, radius, space, type } from '../../theme';
import { Button, Screen, Text } from '../../ui';

// Step 1 of the check-in: where are you. Nearest first, then pick or create.
export default function WhereScreen() {
  const profile = useOwnProfile();
  const city = profile.data?.city;
  const venues = useCityVenues(city?.id);
  const here = useHere();
  const [query, setQuery] = useState('');
  const ranked = useMemo(
    () => rankVenues(venues.data ?? [], { here, query }),
    [venues.data, here, query],
  );
  const name = query.trim();

  const failed = profile.isError || venues.isError;
  const loading = !failed && (profile.isPending || venues.isPending);

  return (
    <Screen edges={['top', 'bottom']}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.close} hitSlop={space.md}>
        <Text tone="muted">cerrar</Text>
      </Pressable>
      <Text variant="title">¿dónde estás?</Text>
      <TextInput
        style={styles.input}
        testID="venue-search"
        value={query}
        onChangeText={setQuery}
        placeholder="busca el sitio"
        placeholderTextColor={color.muted}
        selectionColor={color.accent}
        autoCorrect={false}
        keyboardAppearance="dark"
      />
      {failed ? (
        <View style={styles.state}>
          <Text tone="muted">no hemos podido traer los sitios. prueba otra vez en un rato.</Text>
          <Button
            variant="ghost"
            label="otra vez"
            onPress={() => void (profile.isError ? profile.refetch() : venues.refetch())}
          />
        </View>
      ) : loading ? (
        <Text tone="muted">buscando sitios…</Text>
      ) : (
        <FlatList
          data={ranked}
          keyExtractor={(item) => item.venue.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => <VenueRow item={item} />}
          ListEmptyComponent={<Text tone="muted">{name ? 'ese sitio no está.' : 'aún no hay sitios en tu ciudad.'}</Text>}
          ListFooterComponent={
            offersCreate(ranked, name) ? (
              <Pressable
                accessibilityRole="button"
                testID="venue-create"
                onPress={() => router.push({ pathname: '/check-in/new', params: { name } })}
                style={styles.row}
              >
                <Text>{`crear «${name}»`}</Text>
              </Pressable>
            ) : undefined
          }
        />
      )}
    </Screen>
  );
}

function VenueRow({ item: { venue, meters } }: { item: RankedVenue }) {
  return (
    <Pressable
      accessibilityRole="button"
      testID={`venue-${venue.id}`}
      onPress={() => router.push({ pathname: '/check-in/camera', params: { venueId: venue.id, venueName: venue.name } })}
      style={styles.row}
    >
      <View style={styles.rowText}>
        <Text>{venue.name}</Text>
        <Text variant="label" tone="muted">
          {[KIND_LABEL[venue.kind], meters === null ? null : formatDistance(meters)].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {venue.visibility === 'public' ? null : (
        <Feather name="lock" size={16} color={color.muted} accessibilityLabel="secreto" />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  close: { alignSelf: 'flex-start' },
  input: {
    ...type.body,
    color: color.text,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.muted,
    borderRadius: radius.sm,
  },
  state: { gap: space.md },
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
