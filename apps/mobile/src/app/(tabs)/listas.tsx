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
      <Text variant="title">listas</Text>
      <ScrollView contentContainerStyle={styles.stack}>
        <Text variant="stamp" tone="muted" accessibilityRole="header">
          tus listas
        </Text>
        {lists.isError ? (
          <View style={styles.stack}>
            <Text tone="muted">no hemos podido traer tus listas.</Text>
            <Button variant="ghost" label="reintentar" onPress={() => void lists.refetch()} />
          </View>
        ) : lists.isPending ? (
          <Text tone="muted">…</Text>
        ) : lists.data.length === 0 ? (
          <Text tone="muted">la tuya aún está vacía. junta tus sitios y compártelos.</Text>
        ) : (
          <ListGrid lists={lists.data} />
        )}
        <Button label="nueva lista" onPress={() => router.push('/lists/new')} />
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
        listas de la gente que sabe
      </Text>
      {lists.isError ? (
        <Button variant="ghost" label="reintentar" onPress={() => void lists.refetch()} />
      ) : lists.isPending ? (
        <Text tone="muted">…</Text>
      ) : lists.data.length === 0 ? (
        <Text tone="muted">aún nadie de tu ciudad ni de la gente que sigues ha hecho una lista. busca a alguien y síguele.</Text>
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
