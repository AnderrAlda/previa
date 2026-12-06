import {
  CityId,
  parseNewProfile,
  profileInsertProblem,
  type Database,
  type ProfileProblem,
} from '@previa/core';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
} from 'react-native';
import { z } from 'zod';
import { recheckProfile, useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { color, radius, space, type } from '../theme';
import { Button, Screen, Text } from '../ui';

const City = z.object({ id: CityId, name: z.string() });
type City = z.infer<typeof City>;

function message(problem: ProfileProblem): string {
  switch (problem.kind) {
    case 'invalid':
      switch (problem.field) {
        case 'username':
          return 'el usuario va en minúsculas, de 3 a 30: letras, números, punto o guion bajo.';
        case 'displayName':
          return 'ponte un nombre, de hasta 50 letras.';
        case 'homeCityId':
          return 'elige tu ciudad.';
      }
    case 'taken':
      return 'ese usuario ya lo tiene alguien. prueba otro.';
    case 'blocked':
      return problem.field === 'username'
        ? 'ese usuario no pasa el filtro. sin etiquetas ni insultos.'
        : 'ese nombre no pasa el filtro. sin etiquetas ni insultos.';
    case 'exists':
    case 'unknown':
      return 'no ha salido. prueba otra vez en un rato.';
  }
}

// The root layout shows this screen only in 'needsProfile'. Once the row is
// written, recheckProfile moves the gate to 'ready' and the tabs replace it.
export default function OnboardingScreen() {
  const auth = useAuth();
  const [cities, setCities] = useState<City[]>([]);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [homeCityId, setHomeCityId] = useState<CityId | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void supabase
      .from('cities')
      .select('id, name')
      .order('name')
      .then(({ data, error }) => {
        const parsed = z.array(City).safeParse(data);
        if (error || !parsed.success) setError('no hemos podido traer las ciudades. prueba otra vez en un rato.');
        else setCities(parsed.data);
      });
  }, []);

  async function save() {
    if (auth.status !== 'needsProfile') return;
    const parsed = parseNewProfile({ username, displayName, homeCityId });
    if (!parsed.ok) return setError(message(parsed.problem));
    setBusy(true);
    setError(null);
    const row: Database['public']['Tables']['profiles']['Insert'] = {
      id: auth.session.user.id,
      username: parsed.profile.username,
      display_name: parsed.profile.displayName,
      home_city_id: parsed.profile.homeCityId,
    };
    const { error } = await supabase.from('profiles').insert(row);
    const problem = error ? profileInsertProblem(error) : null;
    if (!problem || problem.kind === 'exists') return recheckProfile();
    setError(message(problem));
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text variant="title">una cosa más</Text>
          <Text tone="muted">cómo te llamas por aquí y de dónde sales.</Text>
          <TextInput
            style={styles.input}
            testID="username"
            value={username}
            onChangeText={(text) => setUsername(text.toLowerCase())}
            placeholder="usuario"
            placeholderTextColor={color.muted}
            selectionColor={color.accent}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username-new"
            keyboardAppearance="dark"
            maxLength={30}
          />
          <TextInput
            style={styles.input}
            testID="display-name"
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="nombre"
            placeholderTextColor={color.muted}
            selectionColor={color.accent}
            autoComplete="name"
            keyboardAppearance="dark"
            maxLength={50}
          />
          <Text variant="label" tone="muted">
            tu ciudad
          </Text>
          {cities.map((city) => {
            const chosen = city.id === homeCityId;
            return (
              <Pressable
                key={city.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
                onPress={() => setHomeCityId(city.id)}
                style={[styles.city, chosen && styles.chosen]}
              >
                <Text tone={chosen ? 'text' : 'muted'}>{city.name.toLowerCase()}</Text>
              </Pressable>
            );
          })}
          <Button label="listo" onPress={() => void save()} disabled={busy} />
          {error ? <Text tone="accent">{error}</Text> : null}
          <Button variant="ghost" label="no soy yo, salir" onPress={() => void supabase.auth.signOut()} />
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  body: { gap: space.md, paddingBottom: space.xl },
  input: {
    ...type.body,
    color: color.text,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.muted,
    borderRadius: radius.sm,
  },
  city: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
    borderRadius: radius.sm,
  },
  chosen: { borderColor: color.text },
});
