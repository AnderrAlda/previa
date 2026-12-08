import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useAudience } from '../../data/audience';
import { space } from '../../theme';
import { Button, Screen, Text, Toggle } from '../../ui';

// Your chosen audience: the only people who see what you mark "secreto".
export default function AudienceScreen() {
  const { query, toggle } = useAudience();

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
        hitSlop={space.md}
      >
        <Text tone="muted">atrás</Text>
      </Pressable>
      <Text variant="title">tu gente</Text>
      <Text tone="muted">lo que marcas como secreto solo lo ven ellos. ni tus seguidores se enteran.</Text>
      {toggle.isError && <Text tone="accent">no se ha guardado. prueba otra vez.</Text>}
      {query.isError ? (
        <View style={styles.state}>
          <Text tone="muted">no hemos podido traer a tu gente.</Text>
          <Button variant="ghost" label="reintentar" onPress={() => void query.refetch()} />
        </View>
      ) : query.isPending ? (
        <Text tone="muted">…</Text>
      ) : (
        <FlatList
          data={query.data}
          keyExtractor={(person) => person.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text tone="muted">aún no te sigue nadie. cuando te sigan, podrás elegir aquí.</Text>}
          renderItem={({ item }) => (
            <View>
              <Toggle
                testID={`audience-${item.username}`}
                label={item.displayName}
                on={item.chosen}
                onChange={(chosen) => toggle.mutate({ memberId: item.id, chosen })}
              />
              <Text variant="label" tone="muted">
                @{item.username}
              </Text>
            </View>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  state: { gap: space.md },
  list: { gap: space.md, paddingBottom: space.xxl },
});
