import { presenceLabel } from '@previa/core';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useUnreadActivity } from '../data/activity';
import { useFriendsPresence, useGhostMode } from '../data/presence';
import { color, size, space } from '../theme';
import { Button, Avatar, Icon, screenPadding, Skeleton, Text } from '../ui';

// The top of the feed: the title, then who is out tonight and roughly where. When nobody shares
// where they are, it only says so above notes (`feedHasNotes`): with an empty feed, the feed's own
// empty state speaks alone.
export function PresenceStrip({ feedHasNotes }: { feedHasNotes: boolean }) {
  const people = useFriendsPresence();
  const ghost = useGhostMode().query;

  return (
    <View style={styles.box}>
      <View style={[styles.stack, screenPadding]}>
        <View style={styles.titleRow}>
          <Text variant="title">noche</Text>
          <ActivityBell />
        </View>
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
        feedHasNotes ? (
          <Text tone="muted" style={screenPadding}>
            ahora mismo nadie comparte por dónde anda.
          </Text>
        ) : null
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

// The way into activity, with a dot while something is unread.
function ActivityBell() {
  const unread = (useUnreadActivity().data ?? 0) > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? 'actividad, hay cosas nuevas' : 'actividad'}
      onPress={() => router.push('/activity')}
      hitSlop={space.sm}
      style={styles.bell}
    >
      <Icon name="bell" />
      {unread && <View style={styles.dot} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bell: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: color.accent,
  },
  box: { gap: space.md, paddingBottom: space.sm },
  stack: { gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  person: { width: 80, alignItems: 'center', gap: space.xs },
});
