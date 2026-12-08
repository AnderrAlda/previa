import { presenceLabel, stopTimeLabel } from '@previa/core';
import { router } from 'expo-router';
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useFeed } from '../../data/feed';
import { useFriendsPresence, useGhostMode } from '../../data/presence';
import { color, radius, space } from '../../theme';
import { Button, Screen, screenPadding, Text } from '../../ui';

type Item = NonNullable<ReturnType<typeof useFeed>['data']>['pages'][number]['items'][number];

export default function NocheScreen() {
  const feed = useFeed();
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Screen bleed>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <FeedCard item={item} />}
        ListHeaderComponent={Presence}
        ListEmptyComponent={
          feed.isError ? (
            <View style={[styles.stack, screenPadding]}>
              <Text tone="muted">no hemos podido cargar lo que ha hecho tu gente.</Text>
              <Button variant="ghost" label="reintentar" onPress={() => void feed.refetch()} />
            </View>
          ) : (
            <Text tone="muted" style={screenPadding}>
              {feed.isPending ? '…' : 'cuando la gente que sigues haga check-in, lo verás aquí.'}
            </Text>
          )
        }
        ListFooterComponent={
          feed.isError && items.length > 0 ? (
            <View style={[styles.stack, screenPadding]}>
              <Text tone="muted">no hemos podido cargar más.</Text>
              <Button
                variant="ghost"
                label="reintentar"
                onPress={() => void (feed.isFetchNextPageError ? feed.fetchNextPage() : feed.refetch())}
              />
            </View>
          ) : feed.isFetchingNextPage ? (
            <Text tone="muted" style={screenPadding}>
              …
            </Text>
          ) : undefined
        }
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage && !feed.isFetchNextPageError) void feed.fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefetching && !feed.isFetchingNextPage}
            onRefresh={() => void feed.refetch()}
          />
        }
        contentContainerStyle={styles.list}
      />
    </Screen>
  );
}

function Presence() {
  const people = useFriendsPresence();
  const ghost = useGhostMode().query;

  return (
    <View style={[styles.stack, screenPadding]}>
      <Text variant="title">noche</Text>
      {ghost.data && <Text tone="muted">vas en modo fantasma. nadie sabe por dónde andas.</Text>}
      {people.isError ? (
        <View style={styles.stack}>
          <Text tone="muted">no hemos podido ver dónde anda tu gente.</Text>
          <Button variant="ghost" label="reintentar" onPress={() => void people.refetch()} />
        </View>
      ) : people.isPending ? (
        <Text tone="muted">…</Text>
      ) : people.data.length === 0 ? (
        <Text tone="muted">cuando tu gente salga, aparecerá aquí. de momento, nadie ha salido.</Text>
      ) : (
        people.data.map((p) => (
          <Pressable
            key={p.userId}
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/u/[handle]', params: { handle: p.username } })}
            style={styles.row}
          >
            <Text>{`${p.displayName} anda ${presenceLabel(p)}`}</Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

function FeedCard({ item }: { item: Item }) {
  const time = stopTimeLabel(item.at, item.night.timeZone);
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push({ pathname: '/u/[handle]', params: { handle: item.author.username } })}
        style={[styles.row, screenPadding]}
      >
        <Text>{item.author.displayName}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`ver la noche de ${item.author.displayName}: ${item.venue.name}, ${time}, parada ${item.position}`}
        onPress={() => router.push(`/night/${item.night.id}`)}
        style={styles.frame}
      >
        <Image
          source={{ uri: item.urls.front }}
          style={styles.front}
          resizeMode="cover"
          accessibilityLabel={`foto de ${item.author.displayName} en ${item.venue.name}`}
        />
        <Image source={{ uri: item.urls.back }} style={styles.back} resizeMode="cover" />
        <Text variant="stamp" tone="accent" style={styles.stamp}>
          {`${time} · parada ${item.position}`}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push(`/venue/${item.venue.id}`)}
        style={[styles.row, screenPadding]}
      >
        <Text variant="label" tone="muted">
          {item.venue.name}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.xl, paddingBottom: space.xxl },
  stack: { gap: space.md },
  row: { minHeight: 44, justifyContent: 'center' },
  card: { gap: space.xs },
  frame: { aspectRatio: 3 / 4, width: '100%', backgroundColor: color.line },
  front: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  back: {
    position: 'absolute',
    top: space.md,
    right: space.md,
    width: '28%',
    aspectRatio: 3 / 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.text,
  },
  stamp: { position: 'absolute', right: space.md, bottom: space.md },
});
