import { t } from '@previa/core';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { nightDateLabel } from '@previa/core';
import { useMyLists, useOthersLists } from '../../data/lists';
import { useSavedRoutes } from '../../data/routes';
import { space } from '../../theme';
import { Button, Screen, Text } from '../../ui';
import { ListGrid } from '../../lists/ListCard';

export default function ListasScreen() {
  const lists = useMyLists();
  return (
    <Screen>
      <Text variant="title">{t.tabs.lists}</Text>
      <ScrollView contentContainerStyle={styles.stack}>
        <Text variant="stamp" tone="muted" accessibilityRole="header">
          {t.listas.mine}
        </Text>
        {lists.isError ? (
          <View style={styles.stack}>
            <Text tone="muted">{t.listas.mineError}</Text>
            <Button variant="ghost" label={t.common.retry} onPress={() => void lists.refetch()} />
          </View>
        ) : lists.isPending ? (
          <Text tone="muted">…</Text>
        ) : lists.data.length === 0 ? (
          <Text tone="muted">{t.listas.mineEmpty}</Text>
        ) : (
          <ListGrid lists={lists.data} />
        )}
        <Button label={t.listas.newList} onPress={() => router.push('/lists/new')} />
        <OthersLists />
        <SavedRoutes />
      </ScrollView>
    </Screen>
  );
}

// The lists of the people who know: whoever you follow and whoever lives in your city.
function OthersLists() {
  const lists = useOthersLists();
  return (
    <View style={styles.stack}>
      <Text variant="stamp" tone="muted" accessibilityRole="header">
        {t.listas.others}
      </Text>
      {lists.isError ? (
        <Button variant="ghost" label={t.common.retry} onPress={() => void lists.refetch()} />
      ) : lists.isPending ? (
        <Text tone="muted">…</Text>
      ) : lists.data.length === 0 ? (
        <Text tone="muted">{t.listas.othersEmpty}</Text>
      ) : (
        <ListGrid lists={lists.data} />
      )}
    </View>
  );
}

function SavedRoutes() {
  const routes = useSavedRoutes();
  return (
    <View style={styles.stack}>
      <Text variant="stamp" tone="muted" accessibilityRole="header">
        {t.listas.routes}
      </Text>
      {routes.isError ? (
        <Button variant="ghost" label={t.common.retry} onPress={() => void routes.refetch()} />
      ) : routes.isPending ? (
        <Text tone="muted">…</Text>
      ) : routes.data.length === 0 ? (
        <Text tone="muted">{t.listas.routesEmpty}</Text>
      ) : (
        routes.data.map((route) => (
          <Pressable
            key={route.nightId}
            accessibilityRole="link"
            accessibilityLabel={t.listas.routeA11y(route.owner, nightDateLabel(route.nightOf))}
            onPress={() => router.push({ pathname: '/night/[id]', params: { id: route.nightId } })}
            style={styles.row}
          >
            <Text>{route.venues.join(' → ') || t.listas.noStops}</Text>
            <Text variant="label" tone="muted">
              {`@${route.owner} · ${nightDateLabel(route.nightOf)}`}
            </Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md, paddingBottom: space.xxl },
  row: { gap: space.xs, minHeight: 56, justifyContent: 'center' },
});
