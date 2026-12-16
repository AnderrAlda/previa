import { t, type UserId } from '@previa/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { pickAvatar, useAvatarEdit, useAvatarUrl } from '../data/avatars';
import { space } from '../theme';
import { Avatar, Button, Text } from '../ui';

// Settings: pick a photo and it is saved at once; "remove photo" goes back to the initials.
export function AvatarEditor({ me, name }: { me: UserId; name: string }) {
  const has = Boolean(useAvatarUrl(me).data);
  const edit = useAvatarEdit(me);
  const [picking, setPicking] = useState(false);
  const [pickFailed, setPickFailed] = useState(false);

  async function choose() {
    setPicking(true);
    setPickFailed(false);
    try {
      const uri = await pickAvatar();
      if (uri) edit.mutate(uri);
    } catch {
      setPickFailed(true);
    } finally {
      setPicking(false);
    }
  }

  const busy = picking || edit.isPending;
  return (
    <View style={styles.row}>
      <Avatar id={me} name={name} size="lg" />
      <View style={styles.actions}>
        <Button variant="ghost" label={has ? t.profile.changePhoto : t.profile.addPhoto} disabled={busy} onPress={() => void choose()} />
        {has ? (
          <Button variant="ghost" label={t.profile.removePhoto} disabled={busy} onPress={() => edit.mutate(null)} />
        ) : null}
        {edit.isError || pickFailed ? (
          <Text tone="accent" accessibilityRole="alert">
            {t.profile.photoFailed}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  actions: { flex: 1, alignItems: 'flex-start' },
});
