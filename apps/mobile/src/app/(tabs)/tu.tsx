import { supabase } from '../../lib/supabase';
import { Button, Screen, Text } from '../../ui';

export default function TuScreen() {
  return (
    <Screen>
      <Text variant="title">tú</Text>
      <Text tone="muted">tus noches, tus sitios y tus listas. todavía no has salido.</Text>
      <Button variant="ghost" label="cerrar sesión" onPress={() => void supabase.auth.signOut()} />
    </Screen>
  );
}
