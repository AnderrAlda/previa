import { badgeBoard, lockedNote, t, type Locked } from '@previa/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFollow, useUserPage, type UserPage } from '../../data/follows';
import { coverOf, useVenueCovers } from '../../data/search';
import { color, radius, size, space } from '../../theme';
import { AUDIENCE_NOTE } from '../../lists/labels';
import { NightGrid } from '../../profile/NightGrid';
import { ProfileHeader } from '../../profile/ProfileHeader';
import { Reveal } from '../../secret/Reveal';
import { ShareProfile } from '../../share/ShareProfile';
import { Stats } from '../../stats/ProfileStats';
import { Button, Icon, Screen, Text, TopBar, VenueThumb } from '../../ui';

export default function UserScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const page = useUserPage(handle);

  return (
    <Screen>
      <TopBar />
      {page.isError ? (
        <View style={styles.state}>
          <Text tone="muted">{t.userScreen.error}</Text>
          <Button variant="ghost" label={t.common.retry} onPress={() => void page.refetch()} />
        </View>
      ) : page.isPending ? (
        <Text variant="title" tone="muted" accessibilityRole="none">
          …
        </Text>
      ) : page.data === null ? (
        <Text tone="muted">{t.userScreen.missing}</Text>
      ) : (
        <UserProfile page={page.data} />
      )}
    </Screen>
  );
}

function Row({
  title,
  leading,
  visibility,
  onPress,
}: {
  title: string;
  leading: ReactNode;
  visibility: keyof typeof AUDIENCE_NOTE;
  onPress: () => void;
}) {
  const note = AUDIENCE_NOTE[visibility];
  return (
    <Pressable style={styles.row} accessibilityRole="button" onPress={onPress}>
      {leading}
      <View style={styles.rowText}>
        <Text>{title}</Text>
        {note && (
          <Text variant="label" tone="muted">
            {note}
          </Text>
        )}
      </View>
      <Icon name="forward" tone="faint" />
    </Pressable>
  );
}

// The padlock for what you cannot see yet: a count, never a name.
function LockedRow({ kind, locked }: { kind: 'venues' | 'lists' | 'nights'; locked: Locked }) {
  const note = lockedNote(kind, locked);
  if (note === null) return null;
  return (
    <View testID={`locked-${kind}`} style={styles.locked}>
      <Icon name="secret" size={16} tone="muted" label={t.share.lock} />
      <Text tone="muted" style={styles.lockedText}>
        {note}
      </Text>
    </View>
  );
}

function UserProfile({ page }: { page: UserPage }) {
  const { profile, venues, lists, nights, locked, followers, following, followedByMe, isSelf } = page;
  // Numbers and badges come from the nights you can see, never from the ones you cannot.
  const badges = badgeBoard(nights).earned.map((b) => b.title);
  const follow = useFollow();
  // Rows that were not on screen last render are the ones a follow just unlocked.
  const ids = [...venues, ...lists].map((row) => row.id);
  const shown = useRef(new Set<string>(ids));
  useEffect(() => {
    shown.current = new Set(ids);
  });
  const fresh = (id: string) => !shown.current.has(id);
  const covers = useVenueCovers(venues.map((venue) => venue.id));

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <ProfileHeader profile={profile} counts={{ followers, following }} badges={badges}>
        {isSelf ? (
          <Text tone="muted">{t.userScreen.itsYou}</Text>
        ) : (
          <View testID="follow-button">
            <Button
              variant={followedByMe ? 'ghost' : 'solid'}
              label={followedByMe ? t.userScreen.unfollow : t.feed.follow}
              disabled={follow.isPending}
              onPress={() => follow.mutate({ userId: profile.id, follow: !followedByMe })}
            />
          </View>
        )}
        {follow.isError && <Text tone="muted">{t.common.tryAgain}</Text>}
        <ShareProfile profile={profile} label={t.userScreen.shareProfile} />
      </ProfileHeader>

      {nights.length > 0 && <Stats diary={nights} whose="sus" />}
      <View style={styles.section}>
        <Text variant="stamp" tone="muted" accessibilityRole="header">
          {t.tu.nights}
        </Text>
        {nights.length > 0 ? (
          <NightGrid nights={nights} />
        ) : (
          lockedNote('nights', locked.nights) === null && <Text tone="muted">{t.userScreen.noNights}</Text>
        )}
        <LockedRow kind="nights" locked={locked.nights} />
      </View>
      <View style={styles.section}>
        <Text variant="stamp" tone="muted" accessibilityRole="header">
          {t.tu.venues}
        </Text>
        {venues.length === 0 && lockedNote('venues', locked.venues) === null ? (
          <Text tone="muted">{t.userScreen.noVenues}</Text>
        ) : (
          venues.map((venue) => (
            <Reveal key={venue.id} animate={fresh(venue.id)}>
              <Row
                title={venue.name}
                leading={<VenueThumb cover={coverOf(covers, venue.id)} name={venue.name} style={styles.thumb} />}
                visibility={venue.visibility}
                onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id } })}
              />
            </Reveal>
          ))
        )}
        <LockedRow kind="venues" locked={locked.venues} />
      </View>
      <View style={styles.section}>
        <Text variant="stamp" tone="muted" accessibilityRole="header">
          {t.tabs.lists}
        </Text>
        {lists.length === 0 && lockedNote('lists', locked.lists) === null ? (
          <Text tone="muted">{t.userScreen.noLists}</Text>
        ) : (
          lists.map((list) => (
            <Reveal key={list.id} animate={fresh(list.id)}>
              <Row
                title={list.title}
                leading={<Icon name="lists" tone="muted" />}
                visibility={list.visibility}
                onPress={() => router.push({ pathname: '/lists/[id]', params: { id: list.id } })}
              />
            </Reveal>
          ))
        )}
        <LockedRow kind="lists" locked={locked.lists} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg, paddingBottom: space.xxl },
  state: { gap: space.md },
  section: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: size.touch + space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  rowText: { flex: 1, gap: 2 },
  thumb: { width: 36, aspectRatio: 3 / 4, borderRadius: radius.sm },
  locked: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  lockedText: { flex: 1 },
});
