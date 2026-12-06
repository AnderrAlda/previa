import { useOwnProfile } from '../../data/queries';
import { supabase } from '../../lib/supabase';
import { Button, Screen, Text } from '../../ui';

export default function TuScreen() {
  const profile = useOwnProfile();

  return (
    <Screen>
      {profile.data ? (
        <>
          <Text variant="title">{profile.data.displayName}</Text>
          <Text tone="muted">@{profile.data.username}</Text>
          <Text tone="muted">{profile.data.city.name.toLowerCase()}</Text>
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
      <Button variant="ghost" label="cerrar sesión" onPress={() => void supabase.auth.signOut()} />
    </Screen>
  );
}
