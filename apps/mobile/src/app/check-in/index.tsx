import { offersCreate, rankVenues, t, type RankedVenue } from '@previa/core';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KIND_LABEL, formatDistance } from '../../check-in/labels';
import { useOwnProfile } from '../../data/queries';
import { useCityVenues } from '../../data/venues';
import { useHere } from '../../lib/location';
import { color, radius, space, type } from '../../theme';
import { Button, CloseButton, Screen, Text } from '../../ui';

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
      <CloseButton />
      <Text variant="title">{t.where.title}</Text>
      <TextInput
        style={styles.input}
        testID="venue-search"
        value={query}
        onChangeText={setQuery}
        placeholder={t.listView.searchVenue}
        placeholderTextColor={color.muted}
        selectionColor={color.accent}
        autoCorrect={false}
        keyboardAppearance="dark"
      />
      {failed ? (
        <View style={styles.state}>
          <Text tone="muted">{t.where.error}</Text>
          <Button
            variant="ghost"
            label={t.camera.again}
            onPress={() => void (profile.isError ? profile.refetch() : venues.refetch())}
          />
        </View>
      ) : loading ? (
        <Text tone="muted">{t.where.loading}</Text>
      ) : (
        <FlatList
          data={ranked}
          keyExtractor={(item) => item.venue.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => <VenueRow item={item} />}
          ListEmptyComponent={<Text tone="muted">{name ? t.listView.noMatch : t.listView.noVenuesInCity}</Text>}
          ListFooterComponent={
            offersCreate(ranked, name) ? (
              <Pressable
                accessibilityRole="button"
                testID="venue-create"
                onPress={() => router.push({ pathname: '/check-in/new', params: { name } })}
                style={styles.row}
              >
                <Text>{t.where.create(name)}</Text>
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
        <Feather name="lock" size={16} color={color.muted} accessibilityLabel={t.common.secret} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
