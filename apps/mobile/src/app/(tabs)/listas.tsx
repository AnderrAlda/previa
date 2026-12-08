import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { nightDateLabel } from '@previa/core';
import { useMyLists } from '../../data/lists';
import { useSavedRoutes } from '../../data/routes';
import { space } from '../../theme';
import { Button, Screen, Text } from '../../ui';
import { AUDIENCE_NOTE } from '../../lists/labels';

export default function ListasScreen() {
  const lists = useMyLists();
  return (
    <Screen>
      <Text variant="title">listas</Text>
      {lists.isError ? (
        <View style={styles.stack}>
          <Text tone="muted">no hemos podido traer tus listas.</Text>
          <Button variant="ghost" label="reintentar" onPress={() => void lists.refetch()} />
        </View>
      ) : lists.isPending ? (
        <Text tone="muted">…</Text>
      ) : (
        <ScrollView contentContainerStyle={styles.stack}>
          {lists.data.length === 0 ? (
            <Text tone="muted">las listas de la gente que sabe. la tuya aún está vacía.</Text>
          ) : (
            lists.data.map((list) => {
              const note = AUDIENCE_NOTE[list.visibility];
              return (
                <Pressable
                  key={list.id}
                  accessibilityRole="button"
                  testID={`list-${list.id}`}
                  onPress={() => router.push({ pathname: '/lists/[id]', params: { id: list.id } })}
                  style={styles.row}
                >
                  <Text>{list.title}</Text>
                  <Text variant="label" tone="muted">
                    {`${list.items.length} ${list.items.length === 1 ? 'sitio' : 'sitios'}`}
                  </Text>
                  {note && (
                    <Text variant="label" tone="muted">
                      {note}
                    </Text>
                  )}
                </Pressable>
              );
            })
          )}
          <Button label="nueva lista" onPress={() => router.push('/lists/new')} />
          <SavedRoutes />
        </ScrollView>
      )}
    </Screen>
  );
}

function SavedRoutes() {
  const routes = useSavedRoutes();
  return (
    <View style={styles.stack}>
      <Text variant="stamp" tone="muted">
        rutas guardadas
      </Text>
      {routes.isError ? (
        <Button variant="ghost" label="reintentar" onPress={() => void routes.refetch()} />
      ) : routes.isPending ? (
        <Text tone="muted">…</Text>
      ) : routes.data.length === 0 ? (
        <Text tone="muted">guarda la ruta de una noche ajena y la tendrás aquí.</Text>
      ) : (
        routes.data.map((route) => (
          <Pressable
            key={route.nightId}
            accessibilityRole="link"
            accessibilityLabel={`ruta de @${route.owner}, ${nightDateLabel(route.nightOf)}`}
            onPress={() => router.push({ pathname: '/night/[id]', params: { id: route.nightId } })}
            style={styles.row}
          >
            <Text>{route.venues.join(' → ') || 'sin paradas a la vista'}</Text>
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
