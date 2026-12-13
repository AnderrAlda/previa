import { filmStamp, type FeedItem } from '@previa/core';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { AMBIENCE_LABEL, GENRE_LABEL } from '../check-in/labels';
import { color, radius, space } from '../theme';
import { Avatar, Badge, screenPadding, Text } from '../ui';

type Item = FeedItem & { urls: { front: string; back: string } };

// One check-in of someone you follow: who, the double photo with its film stamp, the route of the night and the vibe.
export function FeedCard({ item }: { item: Item }) {
  const stamp = filmStamp(item.at, item.night.timeZone);
  const name = item.author.displayName;
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`perfil de ${name}`}
        onPress={() => router.push({ pathname: '/u/[handle]', params: { handle: item.author.username } })}
        style={[styles.author, screenPadding]}
      >
        <Avatar id={item.author.id} name={name} size="sm" />
        <Text numberOfLines={1} style={styles.name}>
          {name}
        </Text>
        <Text variant="small" tone="muted">{`@${item.author.username}`}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`ver la noche de ${name}: ${item.venue.name}, ${stamp}, parada ${item.position}`}
        onPress={() => router.push(`/night/${item.night.id}`)}
        style={({ pressed }) => [styles.frame, pressed && styles.pressed]}
      >
        <Image
          source={{ uri: item.urls.front }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          accessibilityLabel={`foto de ${name} en ${item.venue.name}`}
        />
        <Image source={{ uri: item.urls.back }} style={styles.back} resizeMode="cover" />
        <View style={styles.stamp}>
          <Text variant="stamp" tone="accent">
            {stamp}
          </Text>
        </View>
      </Pressable>
      <View style={[styles.below, screenPadding]}>
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push(`/venue/${item.venue.id}`)}
          style={styles.venue}
        >
          <Text variant="headline" numberOfLines={1}>
            {item.venue.name}
          </Text>
        </Pressable>
        <Route item={item} />
        {item.vibe && (
          <View style={styles.vibe}>
            <Badge label={`${item.vibe.score}/10`} tone="accent" />
            {item.vibe.music.map((g) => (
              <Badge key={g} label={GENRE_LABEL[g]} />
            ))}
            <Badge label={AMBIENCE_LABEL[item.vibe.ambience]} />
          </View>
        )}
      </View>
    </View>
  );
}

// The night so far as dots on a line, this stop lit.
function Route({ item }: { item: Item }) {
  const stops = item.route.length > 0 ? item.route : [{ id: item.id, position: item.position, venue: item.venue }];
  const names = stops.map((s) => s.venue.name).join(' → ');
  return (
    <View
      accessible
      accessibilityLabel={`parada ${item.position} de ${stops.length}: ${names}`}
      style={styles.route}
    >
      <View style={styles.dots}>
        {stops.map((s, i) => (
          <View key={s.id} style={styles.dotRow}>
            {i > 0 && <View style={styles.line} />}
            <View style={[styles.dot, s.id === item.id && styles.here]} />
          </View>
        ))}
      </View>
      <Text variant="small" tone="muted" numberOfLines={2}>
        {`parada ${item.position} de ${stops.length} · `}
        {stops.map((s, i) => (
          <Text key={s.id} variant="small" tone={s.id === item.id ? 'text' : 'muted'}>
            {i > 0 ? ' → ' : ''}
            {s.venue.name}
          </Text>
        ))}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  author: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flexShrink: 1 },
  frame: {
    aspectRatio: 3 / 4,
    marginHorizontal: space.sm,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: color.surface,
  },
  pressed: { opacity: 0.85 },
  back: {
    position: 'absolute',
    top: space.md,
    left: space.md,
    width: '34%',
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: color.bg,
  },
  // A dark backing keeps the orange stamp at AA over any photo.
  stamp: {
    position: 'absolute',
    right: space.md,
    bottom: space.md,
    paddingHorizontal: space.xs,
    borderRadius: radius.sm,
    backgroundColor: color.bg,
  },
  below: { gap: space.sm },
  venue: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  route: { gap: space.xs },
  dots: { flexDirection: 'row', alignItems: 'center' },
  dotRow: { flexDirection: 'row', alignItems: 'center' },
  line: { width: space.lg, height: 2, backgroundColor: color.line },
  dot: { width: 8, height: 8, borderRadius: radius.full, backgroundColor: color.faint },
  here: { width: 12, height: 12, backgroundColor: color.accent },
  vibe: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
