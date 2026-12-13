import { presenceLabel } from '@previa/core';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFriendsPresence, useGhostMode } from '../data/presence';
import { space } from '../theme';
import { Button, Avatar, screenPadding, Skeleton, Text } from '../ui';

// The top of the feed: the title, then who is out tonight and roughly where.
export function PresenceStrip() {
  const people = useFriendsPresence();
  const ghost = useGhostMode().query;

  return (
    <View style={styles.box}>
      <View style={[styles.stack, screenPadding]}>
        <Text variant="title">noche</Text>
        {ghost.data && <Text tone="muted">vas en modo fantasma. nadie sabe por dónde andas.</Text>}
      </View>
      {people.isError ? (
        <View style={[styles.stack, screenPadding]}>
          <Text tone="muted">no hemos podido ver dónde anda tu gente.</Text>
          <Button variant="ghost" label="reintentar" onPress={() => void people.refetch()} />
        </View>
      ) : people.isPending ? (
        <View style={[styles.row, screenPadding]}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} width={56} height={56} round />
          ))}
        </View>
      ) : people.data.length === 0 ? (
        <Text tone="muted" style={screenPadding}>
          cuando tu gente salga, aparecerá aquí. de momento, nadie ha salido.
        </Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, screenPadding]}>
          {people.data.map((p) => (
            <Pressable
              key={p.userId}
              accessibilityRole="link"
              accessibilityLabel={`${p.displayName} anda ${presenceLabel(p)}`}
              onPress={() => router.push({ pathname: '/u/[handle]', params: { handle: p.username } })}
              style={styles.person}
            >
              <Avatar id={p.userId} name={p.displayName} size="lg" out />
              <Text variant="label" numberOfLines={1}>
                {p.displayName}
              </Text>
              <Text variant="label" tone="muted" numberOfLines={1}>
                {presenceLabel(p)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md, paddingBottom: space.sm },
  stack: { gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  person: { width: 80, alignItems: 'center', gap: space.xs },
});
