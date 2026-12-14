import { type ActivityItem } from '@previa/core';
import { router, type Href } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { useActivity } from '../data/activity';
import { color, space } from '../theme';
import { Avatar, BackButton, Button, EmptyState, Icon, ListRow, Screen, screenPadding, Skeleton, Text } from '../ui';

export default function ActivityScreen() {
  const activity = useActivity();
  const fresh = activity.data?.filter((i) => i.unread).length ?? 0;

  return (
    <Screen bleed>
      <FlatList
        data={activity.data ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <Row item={item} />}
        ListHeaderComponent={
          <View style={[styles.stack, screenPadding]}>
            <BackButton fallback="/" />
            <Text variant="title">actividad</Text>
            {fresh > 0 && <Text tone="muted">{fresh === 1 ? '1 cosa nueva' : `${fresh} cosas nuevas`}</Text>}
          </View>
        }
        ListEmptyComponent={
          activity.isError ? (
            <View style={[styles.stack, screenPadding]}>
              <Text tone="muted">no hemos podido cargar tu actividad.</Text>
              <Button variant="ghost" label="reintentar" onPress={() => void activity.refetch()} />
            </View>
          ) : activity.isPending ? (
            <View style={[styles.stack, screenPadding]}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height={48} />
              ))}
            </View>
          ) : (
            <EmptyState
              icon="bell"
              title="todavía nada"
              body="cuando alguien te siga, reaccione o comente tus noches, lo verás aquí."
            />
          )
        }
        contentContainerStyle={styles.list}
      />
    </Screen>
  );
}

function Row({ item }: { item: ActivityItem }) {
  return (
    <View style={screenPadding}>
      <ListRow
        title={item.title}
        subtitle={item.text}
        leading={
          <View>
            {item.actor ? <Avatar id={item.actor.id} name={item.actor.displayName} /> : <Icon name="local" tone="muted" />}
            {item.unread && <View style={styles.dot} testID="unread" />}
          </View>
        }
        onPress={() => router.push(item.href as Href)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm, paddingBottom: space.xxl },
  stack: { gap: space.md },
  dot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: color.accent,
    borderWidth: 2,
    borderColor: color.bg,
  },
});
