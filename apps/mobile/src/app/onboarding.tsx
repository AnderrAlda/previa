import {
  CityId,
  parseNewProfile,
  profileInsertProblem,
  UserId,
  type Database,
  type ProfileProblem,
} from '@previa/core';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { pickAvatar, useAvatarEdit } from '../data/avatars';
import { useFollow, useSuggestedFollows } from '../data/follows';
import { useCities } from '../data/queries';
import { recheckProfile, signOut, useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { decidePushInOnboarding, registerForPush } from '../push';
import { color, radius, space } from '../theme';
import { Avatar, Badge, Button, ListRow, Screen, Text, TextField } from '../ui';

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

type Step = 'city' | 'you' | 'people' | 'push';
const STEPS: Step[] = ['city', 'you', 'people', 'push'];

// The root layout shows this screen only in 'needsProfile'. The profile row is written after
// 'you'; the gate stays here through 'people' and 'push', and recheckProfile at the end moves it
// to 'ready' and the tabs replace it.
export default function OnboardingScreen() {
  const [step, setStep] = useState<Step>('city');
  const [homeCityId, setHomeCityId] = useState<CityId | null>(null);
  const cityName = useCities().data?.find((c) => c.id === homeCityId)?.name.toLowerCase() ?? '';

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text variant="small" tone="muted">
            {`paso ${STEPS.indexOf(step) + 1} de ${STEPS.length}`}
          </Text>
          {step === 'city' ? (
            <CityStep chosen={homeCityId} onChoose={setHomeCityId} onNext={() => setStep('you')} />
          ) : step === 'you' && homeCityId ? (
            <YouStep
              homeCityId={homeCityId}
              onBack={() => setStep('city')}
              onSaved={(savedCityId) => {
                setHomeCityId(savedCityId);
                setStep('people');
              }}
            />
          ) : step === 'people' && homeCityId ? (
            <PeopleStep cityId={homeCityId} cityName={cityName} onNext={() => setStep('push')} />
          ) : (
            <PushStep />
          )}
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function CityStep({ chosen, onChoose, onNext }: { chosen: CityId | null; onChoose: (id: CityId) => void; onNext: () => void }) {
  const cities = useCities();
  return (
    <>
      <Text variant="title">¿de dónde sales?</Text>
      <Text tone="muted">tu ciudad decide qué sitios y qué gente ves primero.</Text>
      <View accessibilityRole="radiogroup" style={styles.list}>
        {(cities.data ?? []).map((city) => {
          const on = city.id === chosen;
          return (
            <Pressable
              key={city.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              onPress={() => onChoose(city.id)}
              style={[styles.city, on && styles.chosen]}
            >
              <Text tone={on ? 'text' : 'muted'}>{city.name.toLowerCase()}</Text>
            </Pressable>
          );
        })}
      </View>
      {cities.isError ? <Text tone="accent">no hemos podido traer las ciudades. prueba otra vez en un rato.</Text> : null}
      <Button label="sigue" onPress={onNext} disabled={chosen === null} />
      <Button variant="ghost" label="no soy yo, salir" onPress={() => void signOut()} />
    </>
  );
}

function YouStep({
  homeCityId,
  onBack,
  onSaved,
}: {
  homeCityId: CityId;
  onBack: () => void;
  onSaved: (savedCityId: CityId) => void;
}) {
  const auth = useAuth();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const avatar = useAvatarEdit(auth.status === 'needsProfile' ? UserId.parse(auth.session.user.id) : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    // The bucket takes the photo only once the profile exists. It is optional: if it does not
    // go up, onboarding carries on and it can be set again in ajustes.
    const upload = async () => {
      if (photo) await avatar.mutateAsync(photo).catch(() => {});
    };
    if (!problem) {
      await upload();
      return onSaved(homeCityId);
    }
    if (problem.kind === 'exists') {
      // An earlier try landed but its answer got lost: go on with the city it saved.
      await upload();
      const saved = await supabase.from('profiles').select('home_city_id').eq('id', row.id).maybeSingle();
      return onSaved(CityId.safeParse(saved.data?.home_city_id).data ?? homeCityId);
    }
    setError(message(problem));
    setBusy(false);
  }

  const shown = displayName.trim() || username || '?';
  return (
    <>
      <Text variant="title">una cosa más</Text>
      <Text tone="muted">cómo te llamas por aquí. así te encuentra tu gente.</Text>
      <View style={styles.preview}>
        <Avatar id={auth.status === 'needsProfile' ? auth.session.user.id : ''} name={shown} size="lg" uri={photo} />
        <View style={styles.previewText}>
          <Text variant="headline" numberOfLines={1}>
            {displayName.trim() || 'tu nombre'}
          </Text>
          <Text tone="muted" numberOfLines={1}>{`@${username || 'usuario'}`}</Text>
        </View>
      </View>
      <Button
        variant="ghost"
        label={photo ? 'cambiar foto' : 'poner foto'}
        disabled={busy}
        onPress={() =>
          void pickAvatar()
            .then((uri) => uri && setPhoto(uri))
            .catch(() => setError('no hemos podido abrir esa foto. prueba con otra.'))
        }
      />
      <TextField
        testID="username"
        value={username}
        onChangeText={(text) => setUsername(text.toLowerCase())}
        placeholder="usuario"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        maxLength={30}
      />
      <TextField
        testID="display-name"
        value={displayName}
        onChangeText={setDisplayName}
        placeholder="nombre"
        autoComplete="name"
        maxLength={50}
      />
      <Button label="listo" onPress={() => void save()} disabled={busy} />
      {error ? (
        <Text tone="accent" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button variant="ghost" label="cambiar de ciudad" onPress={onBack} disabled={busy} />
    </>
  );
}

function PeopleStep({ cityId, cityName, onNext }: { cityId: CityId; cityName: string; onNext: () => void }) {
  const suggested = useSuggestedFollows(cityId);
  const follow = useFollow();
  const [following, setFollowing] = useState<ReadonlySet<UserId>>(new Set());
  const people = suggested.data ?? [];

  const mark = (id: UserId, on: boolean) =>
    setFollowing((now) => {
      const next = new Set(now);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  function toggle(id: UserId) {
    const on = !following.has(id);
    mark(id, on);
    follow.mutate({ userId: id, follow: on }, { onError: () => mark(id, !on) });
  }

  return (
    <>
      <Text variant="title">{`gente de ${cityName}`}</Text>
      <Text tone="muted">los que más salen por aquí. síguelos y tu primera noche no empieza vacía.</Text>
      {suggested.isPending ? null : people.length === 0 ? (
        <Text tone="muted">
          {suggested.isError
            ? 'no hemos podido traer a nadie. ya los encontrarás en buscar.'
            : 'aún no hay nadie por aquí. te toca abrir camino.'}
        </Text>
      ) : (
        <View style={styles.list}>
          {people.map((p) => {
            const on = following.has(p.id);
            return (
              <ListRow
                key={p.id}
                title={p.display_name}
                subtitle={`@${p.username}`}
                leading={<Avatar id={p.id} name={p.display_name} />}
                action={
                  <View style={styles.action}>
                    {p.is_local ? <Badge label="local" tone="accent" /> : null}
                    <Button
                      variant={on ? 'ghost' : 'solid'}
                      label={on ? 'siguiendo' : 'seguir'}
                      accessibilityLabel={`${on ? 'dejar de seguir' : 'seguir'} a ${p.display_name}`}
                      onPress={() => toggle(p.id)}
                    />
                  </View>
                }
              />
            );
          })}
        </View>
      )}
      <Button label={following.size > 0 ? 'sigue' : 'ahora no'} onPress={onNext} />
    </>
  );
}

function PushStep() {
  const [busy, setBusy] = useState(false);
  const auth = useAuth();
  async function finish(ask: boolean) {
    if (auth.status !== 'needsProfile') return;
    setBusy(true);
    decidePushInOnboarding(auth.session.user.id);
    // The token is saved once the profile row exists, which it does by now.
    if (ask) await registerForPush({ ask: true }).catch((e) => console.warn('push registration failed', e));
    recheckProfile();
  }
  return (
    <>
      <Text variant="title">¿te avisamos?</Text>
      <Text tone="muted">
        un aviso por semana a la hora de salir, para que no se te escape la primera parada. nada más: ni ofertas ni
        recordatorios pesados.
      </Text>
      <Text tone="muted">la cámara y la ubicación te las pedimos cuando hagas tu primer check-in, no antes.</Text>
      <Button label="avísame" onPress={() => void finish(true)} disabled={busy} />
      <Button variant="ghost" label="ahora no" onPress={() => void finish(false)} disabled={busy} />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  body: { gap: space.md, paddingBottom: space.xl },
  list: { gap: space.sm },
  city: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
    borderRadius: radius.sm,
  },
  chosen: { borderColor: color.text },
  preview: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  previewText: { flex: 1 },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
