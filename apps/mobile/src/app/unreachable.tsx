import { t } from '@previa/core';
import { recheckProfile, signOut } from '../lib/auth';
import { Button, Screen, Text } from '../ui';

export default function UnreachableScreen() {
  return (
    <Screen edges={['top', 'bottom']}>
      <Text variant="title">{t.common.brand}</Text>
      <Text tone="muted">{t.unreachable.body}</Text>
      <Button label={t.unreachable.retry} onPress={recheckProfile} />
      <Button variant="ghost" label={t.common.signOut} onPress={() => void signOut()} />
    </Screen>
  );
}
