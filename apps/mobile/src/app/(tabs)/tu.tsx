import { badgeBoard, t, type Profile } from '@previa/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ProfileBadges } from '../../badges/Badges';
import { useUserPage } from '../../data/follows';
import { useMyLists } from '../../data/lists';
import { useDiary } from '../../data/nights';
import { coverOf, useVenueCovers } from '../../data/search';
import { useOwnProfile } from '../../data/queries';
import { signOut } from '../../lib/auth';
import { ListGrid } from '../../lists/ListCard';
import { NightGrid } from '../../profile/NightGrid';
import { ProfileHeader } from '../../profile/ProfileHeader';
import { ShareProfile } from '../../share/ShareProfile';
import { ProfileStats } from '../../stats/ProfileStats';
import { radius, space } from '../../theme';
import { Button, ListRow, Screen, Segmented, Text, VenueThumb } from '../../ui';

type Tab = 'noches' | 'listas' | 'sitios';
const tabs = () =>
  [
    { value: 'noches', label: t.tu.nights },
    { value: 'listas', label: t.tabs.lists },
    { value: 'sitios', label: t.tu.venues },
  ] as const;

export default function TuScreen() {
  const profile = useOwnProfile();
  const [tab, setTab] = useState<Tab>('noches');

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {profile.data ? (
          <Header profile={profile.data} />
        ) : profile.isError ? (
          <>
            <Text variant="title">{t.tabs.you}</Text>
            <Text tone="muted">{t.tu.profileError}</Text>
            <Button variant="ghost" label={t.common.retry} onPress={() => void profile.refetch()} />
          </>
        ) : (
          <Text variant="title" tone="muted" accessibilityRole="none">
            …
          </Text>
        )}
        <ProfileStats />
        <Segmented label={t.tu.profile} options={tabs()} value={tab} onChange={setTab} />
        {tab === 'noches' ? (
          <Diary />
        ) : tab === 'listas' ? (
          <MyLists />
        ) : profile.data ? (
          <MyVenues username={profile.data.username} />
        ) : null}
        <ProfileBadges />
        <View style={styles.actions}>
          <Button variant="ghost" label={t.tu.settings} onPress={() => router.push('/settings')} />
          <Button variant="ghost" label={t.common.signOut} onPress={() => void signOut()} />
        </View>
      </ScrollView>
    </Screen>
  );
}

function Header({ profile }: { profile: Profile }) {
  const page = useUserPage(profile.username).data;
  const diary = useDiary().data;
  const badges = diary ? badgeBoard(diary).earned.map((b) => b.title) : [];
  return (
    <ProfileHeader profile={profile} counts={page ?? undefined} badges={badges}>
      <ShareProfile profile={profile} label={t.tu.shareProfile} />
    </ProfileHeader>
  );
}

function Diary() {
  const diary = useDiary();
  return (
    <View style={styles.section}>
      <Text variant="stamp" tone="muted" accessibilityRole="header">
        {t.tu.diary}
      </Text>
      {diary.data ? (
        diary.data.length === 0 ? (
          <Text tone="muted">{t.tu.diaryEmpty}</Text>
        ) : (
          <NightGrid nights={diary.data} />
        )
      ) : diary.isError ? (
        <>
          <Text tone="muted">{t.tu.diaryError}</Text>
          <Button variant="ghost" label={t.common.retry} onPress={() => void diary.refetch()} />
        </>
      ) : (
        <Text tone="muted">…</Text>
      )}
    </View>
  );
}

function MyLists() {
  const lists = useMyLists();
  return lists.data ? (
    lists.data.length === 0 ? (
      <Text tone="muted">{t.tu.listsEmpty}</Text>
    ) : (
      <ListGrid lists={lists.data} />
    )
  ) : lists.isError ? (
    <Button variant="ghost" label={t.common.retry} onPress={() => void lists.refetch()} />
  ) : (
    <Text tone="muted">…</Text>
  );
}

function MyVenues({ username }: { username: string }) {
  const page = useUserPage(username);
  const covers = useVenueCovers(page.data?.venues.map((venue) => venue.id) ?? []);
  return page.data ? (
    page.data.venues.length === 0 ? (
      <Text tone="muted">{t.tu.venuesEmpty}</Text>
    ) : (
      <View>
        {page.data.venues.map((venue) => (
          <ListRow
            key={venue.id}
            title={venue.name}
            leading={<VenueThumb cover={coverOf(covers, venue.id)} name={venue.name} style={styles.thumb} />}
            onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id } })}
          />
        ))}
      </View>
    )
  ) : page.isError ? (
    <Button variant="ghost" label={t.common.retry} onPress={() => void page.refetch()} />
  ) : (
    <Text tone="muted">…</Text>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg, paddingBottom: space.xxl },
  section: { gap: space.sm },
  thumb: { width: 36, aspectRatio: 3 / 4, borderRadius: radius.sm },
  actions: { gap: space.xs },
});
