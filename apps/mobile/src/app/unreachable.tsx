import { recheckProfile, signOut } from '../lib/auth';
import { Button, Screen, Text } from '../ui';

export default function UnreachableScreen() {
  return (
    <Screen edges={['top', 'bottom']}>
      <Text variant="title">previa</Text>
      <Text tone="muted">no llegamos al servidor. mira la conexión y vuelve a probar.</Text>
      <Button label="probar otra vez" onPress={recheckProfile} />
      <Button variant="ghost" label="cerrar sesión" onPress={() => void signOut()} />
    </Screen>
  );
}
