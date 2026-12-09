import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { nightDateLabel, routeLabel, type Night } from '@previa/core';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { ProfileBadges } from '../../badges/Badges';
import { useDiary } from '../../data/nights';
import { useOwnProfile } from '../../data/queries';
import { signOut } from '../../lib/auth';
import { ProfileLocalStamp } from '../../locals/ProfileLocalStamp';
import { ProfileStats } from '../../stats/ProfileStats';
import { color, space } from '../../theme';
import { Button, Screen, Text } from '../../ui';

function shareProfile(username: string) {
  Share.share({ message: Linking.createURL(`/u/${username}`) }).catch((e) => console.warn('share failed', e));
}

export default function TuScreen() {
  const profile = useOwnProfile();

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {profile.data ? (
          <>
            <Text variant="title">{profile.data.displayName}</Text>
            <Text tone="muted">@{profile.data.username}</Text>
            <Text tone="muted">{profile.data.city.name.toLowerCase()}</Text>
            <ProfileLocalStamp userId={profile.data.id} />
            <Button variant="ghost" label="compartir tu perfil" onPress={() => shareProfile(profile.data.username)} />
          </>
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
        <ProfileBadges />
        <Diary />
        <Button variant="ghost" label="ajustes" onPress={() => router.push('/settings')} />
        <Button variant="ghost" label="cerrar sesión" onPress={() => void signOut()} />
      </ScrollView>
    </Screen>
  );
}

function Diary() {
  const diary = useDiary();
  return (
    <View style={styles.diary}>
      <Text variant="stamp" tone="muted" accessibilityRole="header">
        tus noches
      </Text>
      {diary.data ? (
        diary.data.length === 0 ? (
          <Text tone="muted">todavía no has salido. tu primer check-in abre tu primera noche.</Text>
        ) : (
          diary.data.map((night) => <DiaryEntry key={night.id} night={night} />)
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

function DiaryEntry({ night }: { night: Night }) {
  const date = nightDateLabel(night.nightOf);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`noche del ${date}`}
      onPress={() => router.push(`/night/${night.id}`)}
      style={styles.entry}
    >
      <Text>{date}</Text>
      <Text tone="muted">{routeLabel(night.stops) || 'sin paradas'}</Text>
      {night.companions.length > 0 ? (
        <Text variant="label" tone="muted">
          con {night.companions.map((c) => `@${c.username}`).join(', ')}
        </Text>
      ) : null}
      {night.review ? <Text numberOfLines={2}>{night.review}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.md, paddingBottom: space.xxl },
  diary: { gap: space.sm },
  entry: {
    gap: space.xs,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
});
