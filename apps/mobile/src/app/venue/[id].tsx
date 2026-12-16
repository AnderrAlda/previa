import {
  localsIn,
  peopleWhoWent,
  reviewsOf,
  splitVisitors,
  t,
  VenueId,
  type Username,
  type VenueVisitor,
} from '@previa/core';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KIND_LABEL } from '../../check-in/labels';
import { useVenueHeat } from '../../data/heat';
import { useLocalBadges } from '../../data/locals';
import { useVenuePage, type VenueFicha } from '../../data/venues';
import { AUDIENCE_NOTE } from '../../lists/labels';
import { color, space } from '../../theme';
import { Avatar, Badge, Button, Heat, Icon, ListRow, LocalStamp, PhotoCard, Screen, Text, TopBar } from '../../ui';
import { VenueMosaic } from '../../venue/VenueMosaic';
import { VibeCard } from '../../venue/VibeCard';

// Three rows of photos: enough to feel the place without burying the reviews below.
const GALLERY = 9;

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
          <Text tone="muted">{t.venueScreen.error}</Text>
          <Button variant="ghost" label={t.common.retry} onPress={() => void page.refetch()} />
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
      <Icon name="secret" size={24} tone="muted" />
      <Text tone="muted">{t.venueScreen.locked}</Text>
    </View>
  );
}

function Ficha({ page }: { page: VenueFicha }) {
  const { venue, vibe, checkins, lists, following } = page;
  const { followed, others } = splitVisitors(peopleWhoWent(checkins), following);
  const note = AUDIENCE_NOTE[venue.visibility];
  const reviews = reviewsOf(checkins);
  const locals = localsIn(useLocalBadges(reviews.map((r) => r.userId)).data ?? [], venue.cityId);
  const heat = useVenueHeat([venue.id]).data;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <VenueMosaic shots={checkins} />
      <View style={styles.head}>
        <Text variant="title">{venue.name}</Text>
        <Text tone="muted">{KIND_LABEL[venue.kind]}</Text>
      </View>
      <View style={styles.status}>
        {heat ? <Heat people={heat(venue.id)} /> : null}
        {note ? <Badge icon="secret" label={note} /> : null}
      </View>

      {vibe === null ? (
        <Text tone="muted">{t.search.noNotes}</Text>
      ) : (
        <>
          <Score score={vibe.avgScore} count={vibe.ratingsCount} />
          <VibeCard vibe={vibe} />
        </>
      )}

      <Button
        label={t.venueScreen.checkInHere}
        onPress={() =>
          router.push({ pathname: '/check-in/camera', params: { venueId: venue.id, venueName: venue.name } })
        }
      />

      {followed.length + others.length > 0 ? (
        <>
          <Text variant="stamp" tone="muted" accessibilityRole="header">
            {t.venueScreen.whoWent}
          </Text>
          {followed.length > 0 ? <People title={t.venueScreen.followed} people={followed} /> : null}
          {others.length > 0 ? <People title={followed.length > 0 ? t.venueScreen.more : undefined} people={others} /> : null}
        </>
      ) : null}

      {lists.length > 0 ? (
        <>
          <Text variant="stamp" tone="muted" accessibilityRole="header">
            {t.venueScreen.inLists}
          </Text>
          {lists.map((list) => (
            <ListRow
              key={list.id}
              title={list.title}
              subtitle={t.lists.by(list.owner)}
              onPress={() => router.push({ pathname: '/lists/[id]', params: { id: list.id } })}
            />
          ))}
        </>
      ) : null}

      <Text variant="stamp" tone="muted" accessibilityRole="header">
        {t.venueScreen.photos}
      </Text>
      {checkins.length === 0 ? (
        <Text tone="muted">{t.venueScreen.noPhotos}</Text>
      ) : (
        <View style={styles.grid}>
          {checkins.slice(0, GALLERY).map((shot) => (
            <View key={shot.id} style={styles.cell}>
              <PhotoCard
                source={{ uri: shot.urls.front }}
                label={t.venue.photoBy(shot.username)}
                onPress={() => openProfile(shot.username)}
              />
            </View>
          ))}
        </View>
      )}

      <Text variant="stamp" tone="muted" accessibilityRole="header">
        {t.venueScreen.reviews}
      </Text>
      {reviews.length === 0 ? (
        <Text tone="muted">{t.venueScreen.noReviews}</Text>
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
              {locals.has(r.userId) ? <LocalStamp label={t.venueScreen.local} /> : null}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

// The big average and how many notes it comes from, read as "nota 8,5 de 10, 12 notas".
function Score({ score, count }: { score: number; count: number }) {
  const value = score.toString().replace('.', t.common.decimalSeparator);
  const notes = t.venueScreen.notes(count);
  return (
    <View style={styles.score} accessible accessibilityLabel={t.venueScreen.scoreA11y(value, notes)}>
      <Text variant="display">{value}</Text>
      <View>
        <Text tone="muted">/10</Text>
        <Text variant="label" tone="muted">
          {notes}
        </Text>
      </View>
    </View>
  );
}

function People({ title, people }: { title?: string | undefined; people: VenueVisitor[] }) {
  return (
    <View style={styles.group}>
      {title ? (
        <Text variant="label" tone="muted">
          {title}
        </Text>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.people}>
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
    </View>
  );
}

function openProfile(handle: Username) {
  router.push({ pathname: '/u/[handle]', params: { handle } });
}

const styles = StyleSheet.create({
  content: { gap: space.md, paddingBottom: space.xxl },
  state: { gap: space.md },
  head: { gap: space.xs },
  status: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.md },
  score: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  review: {
    gap: space.xs,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  byline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  group: { gap: space.sm },
  people: { gap: space.md },
  person: { alignItems: 'center', gap: space.xs, maxWidth: 72 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  cell: { width: '32%' },
});
