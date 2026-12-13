import { formatEuros, localsIn, peopleWhoWent, reviewsOf, VenueId, type Username, type VenueVibe } from '@previa/core';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  AMBIENCE_LABEL,
  CROWD_AGE_LABEL,
  DOOR_EASE_LABEL,
  DRESS_CODE_LABEL,
  GENRE_LABEL,
  hourLabel,
  KIND_LABEL,
} from '../../check-in/labels';
import { useVenueHeat } from '../../data/heat';
import { useLocalBadges } from '../../data/locals';
import { useVenuePage, type VenueFicha, type VenueShot } from '../../data/venues';
import { AUDIENCE_NOTE } from '../../lists/labels';
import { color, radius, space } from '../../theme';
import { Avatar, Button, Heat, ListRow, LocalStamp, Screen, Text, TopBar } from '../../ui';

const MAX_GENRES = 3;

export default function VenueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const page = useVenuePage(id);
  const validId = VenueId.safeParse(id).success;

  return (
    <Screen>
      {/* On a venue, check-in goes straight to the camera for this place. */}
      <TopBar
        checkIn={
          page.data
            ? { pathname: '/check-in/camera', params: { venueId: page.data.venue.id, venueName: page.data.venue.name } }
            : '/check-in'
        }
      />
      {!validId ? (
        <Locked />
      ) : page.data ? (
        <Ficha page={page.data} />
      ) : page.isError ? (
        <View style={styles.state}>
          <Text tone="muted">no hemos podido traer este sitio.</Text>
          <Button variant="ghost" label="reintentar" onPress={() => void page.refetch()} />
        </View>
      ) : page.isPending ? (
        <Text variant="title" tone="muted" accessibilityRole="none">
          …
        </Text>
      ) : (
        <Locked />
      )}
    </Screen>
  );
}

function Locked() {
  return (
    <View style={styles.state}>
      <Feather name="lock" size={24} color={color.muted} />
      <Text tone="muted">este sitio es secreto o no existe.</Text>
    </View>
  );
}

function Ficha({ page }: { page: VenueFicha }) {
  const { venue, vibe, checkins, lists } = page;
  const people = peopleWhoWent(checkins);
  const note = AUDIENCE_NOTE[venue.visibility];
  const reviews = reviewsOf(checkins);
  const locals = localsIn(useLocalBadges(reviews.map((r) => r.userId)).data ?? [], venue.cityId);
  const heat = useVenueHeat([venue.id]).data;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text variant="title">{venue.name}</Text>
      <Text tone="muted">{KIND_LABEL[venue.kind]}</Text>
      {heat ? <Heat people={heat(venue.id)} /> : null}
      {venue.visibility !== 'public' ? (
        <View style={styles.lock}>
          <Feather name="lock" size={14} color={color.muted} />
          <Text variant="label" tone="muted">
            {note}
          </Text>
        </View>
      ) : null}

      {vibe === null ? (
        <Text tone="muted">aún sin notas</Text>
      ) : (
        <>
          <Text>
            {vibe.avgScore.toString().replace('.', ',')} · {vibe.ratingsCount}{' '}
            {vibe.ratingsCount === 1 ? 'nota' : 'notas'}
          </Text>
          <VibeLines vibe={vibe} />
        </>
      )}

      {people.length > 0 ? (
        <>
          <Text variant="stamp" tone="muted" accessibilityRole="header">
            quién ha ido
          </Text>
          <ScrollView horizontal contentContainerStyle={styles.people}>
            {people.map((p) => (
              <Pressable
                key={p.userId}
                accessibilityRole="link"
                accessibilityLabel={`@${p.username}`}
                onPress={() => openProfile(p.username)}
                style={styles.person}
              >
                <Avatar id={p.userId} name={p.username} />
                <Text variant="small" tone="muted" numberOfLines={1}>
                  @{p.username}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : null}

      {lists.length > 0 ? (
        <>
          <Text variant="stamp" tone="muted" accessibilityRole="header">
            en listas
          </Text>
          {lists.map((list) => (
            <ListRow
              key={list.id}
              title={list.title}
              subtitle={`de @${list.owner}`}
              onPress={() => router.push({ pathname: '/lists/[id]', params: { id: list.id } })}
            />
          ))}
        </>
      ) : null}

      <Text variant="stamp" tone="muted" accessibilityRole="header">
        fotos
      </Text>
      {checkins.length === 0 ? (
        <Text tone="muted">aún sin fotos</Text>
      ) : (
        checkins.map((shot) => <Shot key={shot.id} shot={shot} />)
      )}

      <Text variant="stamp" tone="muted" accessibilityRole="header">
        reseñas
      </Text>
      {reviews.length === 0 ? (
        <Text tone="muted">aún sin reseñas</Text>
      ) : (
        reviews.map((r) => (
          <View key={r.id} style={styles.review}>
            <Text>{r.review}</Text>
            <View style={styles.byline}>
              <Pressable accessibilityRole="link" onPress={() => openProfile(r.username)} hitSlop={space.sm}>
                <Text variant="label" tone="muted">
                  {r.score}/10 · @{r.username}
                </Text>
              </Pressable>
              {locals.has(r.userId) ? <LocalStamp label="local" /> : null}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function VibeLines({ vibe }: { vibe: VenueVibe }) {
  const lines = [
    vibe.genres
      .slice(0, MAX_GENRES)
      .map((g) => GENRE_LABEL[g])
      .join(', '),
    AMBIENCE_LABEL[vibe.ambience],
    `gente de ${CROWD_AGE_LABEL[vibe.crowdAge]}`,
    `vestimenta ${DRESS_CODE_LABEL[vibe.dressCode]}`,
    `puerta: ${DOOR_EASE_LABEL[vibe.doorEase]}`,
    `se llena a las ${hourLabel(vibe.fillsAtHour)}, se vacía a las ${hourLabel(vibe.emptiesAtHour)}`,
    `copa ${formatEuros(vibe.medianDrinkCents)} · caña ${formatEuros(vibe.medianBeerCents)}`,
    `entrada ${vibe.medianEntryCents === 0 ? 'gratis' : formatEuros(vibe.medianEntryCents)}`,
  ];
  return (
    <View style={styles.vibe}>
      {lines.map((line) => (
        <Text key={line} tone="muted">
          {line}
        </Text>
      ))}
    </View>
  );
}

function Shot({ shot }: { shot: VenueShot }) {
  return (
    <View style={styles.shot}>
      <View style={styles.frame}>
        <Image
          source={{ uri: shot.urls.front }}
          style={styles.front}
          resizeMode="cover"
          accessibilityLabel={`foto de @${shot.username}`}
        />
        <Image source={{ uri: shot.urls.back }} style={styles.back} resizeMode="cover" />
      </View>
      <Pressable accessibilityRole="link" onPress={() => openProfile(shot.username)} hitSlop={space.sm}>
        <Text variant="label" tone="muted">
          @{shot.username}
        </Text>
      </Pressable>
    </View>
  );
}

function openProfile(handle: Username) {
  router.push({ pathname: '/u/[handle]', params: { handle } });
}

const styles = StyleSheet.create({
  content: { gap: space.md, paddingBottom: space.xxl },
  state: { gap: space.md },
  lock: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  vibe: { gap: space.xs },
  review: {
    gap: space.xs,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  byline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  shot: { gap: space.xs },
  people: { gap: space.md },
  person: { alignItems: 'center', gap: space.xs, maxWidth: 72 },
  frame: { aspectRatio: 3 / 4, width: '100%', backgroundColor: color.line },
  front: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  back: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: '28%',
    aspectRatio: 3 / 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.text,
  },
});
