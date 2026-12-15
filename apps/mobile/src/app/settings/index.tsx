import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useActivityPush } from '../../data/activity';
import { useGhostMode } from '../../data/presence';
import { useOwnProfile } from '../../data/queries';
import { deleteAccount, useMyId } from '../../lib/auth';
import { AvatarEditor } from '../../profile/AvatarEditor';
import { space } from '../../theme';
import { BackButton, Button, Screen, Text, Toggle } from '../../ui';

export default function SettingsScreen() {
  const { query, toggle } = useGhostMode();
  const me = useMyId();
  const profile = useOwnProfile().data;

  return (
    <Screen>
      <BackButton fallback="/tu" />
      <Text variant="title">ajustes</Text>
      {me && profile ? <AvatarEditor me={me} name={profile.displayName} /> : null}
      <Toggle
        testID="ghost-switch"
        label="modo fantasma"
        on={query.data ?? false}
        disabled={query.data === undefined}
        onChange={(ghost) => toggle.mutate(ghost)}
      />
      <Text tone="muted">tus amigos dejan de ver por dónde andas, y lo último que publicaste se borra.</Text>
      {toggle.isError && <Text tone="accent">no se ha guardado. prueba otra vez.</Text>}
      {query.isError && <Button variant="ghost" label="reintentar" onPress={() => void query.refetch()} />}
      <ActivityPush />
      <Pressable
        testID="audience-link"
        accessibilityRole="button"
        onPress={() => router.push('/settings/audience')}
        style={styles.link}
      >
        <Text>tu gente</Text>
        <Text tone="muted">quién ve lo que marcas como secreto.</Text>
      </Pressable>
      <DeleteAccount />
    </Screen>
  );
}

function ActivityPush() {
  const { query, toggle } = useActivityPush();
  return (
    <>
      <Toggle
        testID="activity-push-switch"
        label="avisos de actividad"
        on={query.data ?? true}
        disabled={query.data === undefined}
        onChange={(on) => toggle.mutate(on)}
      />
      <Text tone="muted">te avisamos cuando alguien te sigue, comenta tus noches o se copia tu ruta.</Text>
      {toggle.isError && <Text tone="accent">no se ha guardado. prueba otra vez.</Text>}
    </>
  );
}

// On success the auth gate sees the sign-out and swaps to the sign-in screen.
function DeleteAccount() {
  const me = useMyId();
  const [asking, setAsking] = useState(false);
  const remove = useMutation({
    mutationFn: async () => {
      if (me === null) throw new Error('deleting an account needs a signed-in user');
      await deleteAccount(me);
    },
  });
  if (!asking) return <Button variant="ghost" label="borrar cuenta" onPress={() => setAsking(true)} />;
  return (
    <View style={styles.confirm}>
      <Text tone="muted">
        se borra todo: tus noches, fotos, notas, listas y a quién sigues. no hay vuelta atrás.
      </Text>
      <Button label="sí, borrar mi cuenta" disabled={remove.isPending} onPress={() => remove.mutate()} />
      <Button variant="ghost" label="mejor no" disabled={remove.isPending} onPress={() => setAsking(false)} />
      {remove.isError ? <Text tone="accent">no ha salido. prueba otra vez en un rato.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  link: { gap: space.xs, paddingVertical: space.md },
  confirm: { gap: space.sm },
});
