import { nightDateLabel, routeLabel, t, type Night } from '@previa/core';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNightCovers } from '../data/nights';
import { space } from '../theme';
import { PhotoCard, Text } from '../ui';

// Your nights as photos, two to a row, newest first: the last stop's photo, the date, the route, who
// came along and the start of your review.
export function NightGrid({ nights }: { nights: readonly Night[] }) {
  const covers = useNightCovers(nights).data;
  return (
    <View style={styles.grid}>
      {nights.map((night) => {
        const date = nightDateLabel(night.nightOf);
        const url = covers?.get(night.id);
        return (
          <Pressable
            key={night.id}
            accessibilityRole="link"
            accessibilityLabel={t.profile.nightOf(date)}
            onPress={() => router.push(`/night/${night.id}`)}
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
          >
            <View aria-hidden>
              <PhotoCard source={url ? { uri: url } : null} label={t.profile.nightPhoto(date)} aspect={4 / 5} />
            </View>
            <Text variant="small">{date}</Text>
            <Text variant="small" tone="muted" numberOfLines={2}>
              {routeLabel(night.stops) || t.profile.noStops}
            </Text>
            {night.companions.length > 0 ? (
              <Text variant="label" tone="muted" numberOfLines={1}>
                {t.profile.with(night.companions.map((c) => `@${c.username}`).join(', '))}
              </Text>
            ) : null}
            {night.review ? (
              <Text variant="small" numberOfLines={2}>
                {night.review}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  tile: { width: '48.5%', gap: space.xs },
  pressed: { opacity: 0.8 },
});
