import { badgeBoard, type Profile } from '@previa/core';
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
const TABS = [
  { value: 'noches', label: 'noches' },
  { value: 'listas', label: 'listas' },
  { value: 'sitios', label: 'sitios' },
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
            <Text variant="title">tú</Text>
            <Text tone="muted">no hemos podido traer tu perfil.</Text>
            <Button variant="ghost" label="reintentar" onPress={() => void profile.refetch()} />
          </>
        ) : (
          <Text variant="title" tone="muted" accessibilityRole="none">
            …
          </Text>
        )}
        <ProfileStats />
        <Segmented label="tu perfil" options={TABS} value={tab} onChange={setTab} />
        {tab === 'noches' ? (
          <Diary />
        ) : tab === 'listas' ? (
          <MyLists />
        ) : profile.data ? (
          <MyVenues username={profile.data.username} />
        ) : null}
        <ProfileBadges />
        <View style={styles.actions}>
          <Button variant="ghost" label="ajustes" onPress={() => router.push('/settings')} />
          <Button variant="ghost" label="cerrar sesión" onPress={() => void signOut()} />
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
      <ShareProfile profile={profile} label="compartir tu perfil" />
    </ProfileHeader>
  );
}

function Diary() {
  const diary = useDiary();
  return (
    <View style={styles.section}>
      <Text variant="stamp" tone="muted" accessibilityRole="header">
        tus noches
      </Text>
      {diary.data ? (
        diary.data.length === 0 ? (
          <Text tone="muted">todavía no has salido. tu primer check-in abre tu primera noche.</Text>
        ) : (
          <NightGrid nights={diary.data} />
        )
      ) : diary.isError ? (
        <>
          <Text tone="muted">no hemos podido traer tus noches.</Text>
          <Button variant="ghost" label="reintentar" onPress={() => void diary.refetch()} />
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
      <Text tone="muted">aún no tienes listas. las haces desde la pestaña listas.</Text>
    ) : (
      <ListGrid lists={lists.data} />
    )
  ) : lists.isError ? (
    <Button variant="ghost" label="reintentar" onPress={() => void lists.refetch()} />
  ) : (
    <Text tone="muted">…</Text>
  );
}

function MyVenues({ username }: { username: string }) {
  const page = useUserPage(username);
  const covers = useVenueCovers(page.data?.venues.map((venue) => venue.id) ?? []);
  return page.data ? (
    page.data.venues.length === 0 ? (
      <Text tone="muted">no has dado de alta ningún sitio.</Text>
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
    <Button variant="ghost" label="reintentar" onPress={() => void page.refetch()} />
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
