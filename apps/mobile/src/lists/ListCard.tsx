import { listCoverVenues, type List } from '@previa/core';

// Someone else's list also names its author.
type CardList = List & { owner?: string };
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useVenueCovers } from '../data/search';
import { color, radius, space } from '../theme';
import { Icon, Text } from '../ui';
import { AUDIENCE_NOTE } from './labels';

// Lists two to a row, each under a cover made of its venues' newest photos.
export function ListGrid({ lists }: { lists: readonly CardList[] }) {
  // Best effort: a venue without a recent photo leaves its list with fewer pictures, or the icon.
  const covers = useVenueCovers([...new Set(lists.flatMap((l) => listCoverVenues(l.items)))]).data;
  return (
    <View style={styles.grid}>
      {lists.map((list) => (
        <ListCard key={list.id} list={list} covers={covers} />
      ))}
    </View>
  );
}

function ListCard({ list, covers }: { list: CardList; covers: Map<string, string> | undefined }) {
  const urls = listCoverVenues(list.items).flatMap((id) => covers?.get(id) ?? []);
  const count = `${list.items.length} ${list.items.length === 1 ? 'sitio' : 'sitios'}`;
  const note = AUDIENCE_NOTE[list.visibility];
  return (
    <Pressable
      accessibilityRole="button"
      testID={`list-${list.id}`}
      onPress={() => router.push({ pathname: '/lists/[id]', params: { id: list.id } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.cover} aria-hidden>
        {urls.length === 0 ? (
          <Icon name="lists" tone="faint" size={32} />
        ) : urls.length < 4 ? (
          <Image source={{ uri: urls[0] }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          urls.map((uri) => <Image key={uri} source={{ uri }} style={styles.quarter} resizeMode="cover" />)
        )}
      </View>
      <Text numberOfLines={2}>{list.title}</Text>
      {list.owner ? (
        <Text variant="label" tone="muted" numberOfLines={1}>
          {`de @${list.owner}`}
        </Text>
      ) : null}
      <Text variant="label" tone="muted">
        {count}
      </Text>
      {note ? (
        <Text variant="label" tone="muted">
          {note}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  card: { width: '48.5%', gap: space.xs },
  cover: {
    aspectRatio: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: color.surface,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quarter: { width: '50%', height: '50%' },
  pressed: { opacity: 0.8 },
});
