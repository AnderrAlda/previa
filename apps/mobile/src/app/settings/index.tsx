import { t } from '@previa/core';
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
      <Text variant="title">{t.tu.settings}</Text>
      {me && profile ? <AvatarEditor me={me} name={profile.displayName} /> : null}
      <Toggle
        testID="ghost-switch"
        label={t.settings.ghost}
        on={query.data ?? false}
        disabled={query.data === undefined}
        onChange={(ghost) => toggle.mutate(ghost)}
      />
      <Text tone="muted">{t.settings.ghostBody}</Text>
      {toggle.isError && <Text tone="accent">{t.settings.notSaved}</Text>}
      {query.isError && <Button variant="ghost" label={t.common.retry} onPress={() => void query.refetch()} />}
      <ActivityPush />
      <Pressable
        testID="audience-link"
        accessibilityRole="button"
        onPress={() => router.push('/settings/audience')}
        style={styles.link}
      >
        <Text>{t.audience.title}</Text>
        <Text tone="muted">{t.settings.audienceBody}</Text>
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
        label={t.settings.activityPush}
        on={query.data ?? true}
        disabled={query.data === undefined}
        onChange={(on) => toggle.mutate(on)}
      />
      <Text tone="muted">{t.settings.activityPushBody}</Text>
      {toggle.isError && <Text tone="accent">{t.settings.notSaved}</Text>}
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
  if (!asking) return <Button variant="ghost" label={t.settings.deleteAccount} onPress={() => setAsking(true)} />;
  return (
    <View style={styles.confirm}>
      <Text tone="muted">{t.settings.deleteWarning}</Text>
      <Button label={t.settings.confirmDelete} disabled={remove.isPending} onPress={() => remove.mutate()} />
      <Button variant="ghost" label={t.lists.keep} disabled={remove.isPending} onPress={() => setAsking(false)} />
      {remove.isError ? <Text tone="accent">{t.common.tryAgainLater}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  link: { gap: space.xs, paddingVertical: space.md },
  confirm: { gap: space.sm },
});
