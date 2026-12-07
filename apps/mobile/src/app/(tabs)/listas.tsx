import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useMyLists } from '../../data/lists';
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
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md, paddingBottom: space.xxl },
  row: { gap: space.xs, minHeight: 56, justifyContent: 'center' },
});
