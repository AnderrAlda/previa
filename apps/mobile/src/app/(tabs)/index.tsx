import { t } from '@previa/core';
import { useQueryClient } from '@tanstack/react-query';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useFeed } from '../../data/feed';
import { FeedCard } from '../../feed/FeedCard';
import { FeedEmpty } from '../../feed/FeedEmpty';
import { FeedSkeleton } from '../../feed/FeedSkeleton';
import { PresenceStrip } from '../../feed/PresenceStrip';
import { space } from '../../theme';
import { Button, Screen, screenPadding, Text } from '../../ui';

export default function NocheScreen() {
  const feed = useFeed();
  const queryClient = useQueryClient();
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Screen bleed>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <FeedCard item={item} />}
        // A card is most of a screen tall: mount the first two, then about two screens either side, so
        // opening the app downloads the photos near the screen instead of the whole page (#97).
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={5}
        ListHeaderComponent={<PresenceStrip feedHasNotes={items.length > 0} />}
        ListEmptyComponent={
          feed.isError ? (
            <View style={[styles.stack, screenPadding]}>
              <Text tone="muted">{t.home.loadError}</Text>
              <Button variant="ghost" label={t.common.retry} onPress={() => void feed.refetch()} />
            </View>
          ) : feed.isPending ? (
            <FeedSkeleton />
          ) : (
            <FeedEmpty />
          )
        }
        ListFooterComponent={
          feed.isError && items.length > 0 ? (
            <View style={[styles.stack, screenPadding]}>
              <Text tone="muted">{t.home.loadMoreError}</Text>
              <Button
                variant="ghost"
                label={t.common.retry}
                onPress={() => void (feed.isFetchNextPageError ? feed.fetchNextPage() : feed.refetch())}
              />
            </View>
          ) : feed.isFetchingNextPage ? (
            <FeedSkeleton cards={1} />
          ) : undefined
        }
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage && !feed.isFetchNextPageError) void feed.fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefetching && !feed.isFetchingNextPage}
            onRefresh={() => {
              void queryClient.invalidateQueries({ queryKey: ['presence'] });
              void feed.refetch();
            }}
          />
        }
        contentContainerStyle={styles.list}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.xl, paddingBottom: space.xxl },
  stack: { gap: space.md },
});
