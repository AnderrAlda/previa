import { presenceLabel } from '@previa/core';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFriendsPresence, useGhostMode } from '../../data/presence';
import { space } from '../../theme';
import { Button, Screen, Text } from '../../ui';

export default function NocheScreen() {
  const people = useFriendsPresence();
  const ghost = useGhostMode().query;

  return (
    <Screen>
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
        <ScrollView contentContainerStyle={styles.stack}>
          {people.data.map((p) => (
            <Pressable
              key={p.userId}
              accessibilityRole="link"
              onPress={() => router.push({ pathname: '/u/[handle]', params: { handle: p.username } })}
              style={styles.row}
            >
              <Text>{`${p.displayName} anda ${presenceLabel(p)}`}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md, paddingBottom: space.xxl },
  row: { minHeight: 44, justifyContent: 'center' },
});
