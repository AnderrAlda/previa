import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Share } from 'react-native';
import { useOwnProfile } from '../../data/queries';
import { signOut } from '../../lib/auth';
import { Button, Screen, Text } from '../../ui';

function shareProfile(username: string) {
  Share.share({ message: Linking.createURL(`/u/${username}`) }).catch((e) => console.warn('share failed', e));
}

export default function TuScreen() {
  const profile = useOwnProfile();

  return (
    <Screen>
      {profile.data ? (
        <>
          <Text variant="title">{profile.data.displayName}</Text>
          <Text tone="muted">@{profile.data.username}</Text>
          <Text tone="muted">{profile.data.city.name.toLowerCase()}</Text>
          <Button
            variant="ghost"
            label="compartir tu perfil"
            onPress={() => shareProfile(profile.data.username)}
          />
        </>
      ) : profile.isError ? (
        <>
          <Text variant="title">tú</Text>
          <Text tone="muted">no hemos podido traer tu perfil.</Text>
          <Button variant="ghost" label="reintentar" onPress={() => void profile.refetch()} />
        </>
      ) : (
        <Text variant="title" tone="muted">
          …
        </Text>
      )}
      <Text tone="muted">tus noches, tus sitios y tus listas. todavía no has salido.</Text>
      <Button variant="ghost" label="ajustes" onPress={() => router.push('/settings')} />
      <Button variant="ghost" label="cerrar sesión" onPress={() => void signOut()} />
    </Screen>
  );
}
