import { DataFailure, filmStamp, NIGHT_REVIEW_MAX, nightDateLabel, NightId, nightShare, routeLabel, stopTimeLabel } from '@previa/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFriends, useNight, useSaveNightReview, useToggleCompanion, type NightPage } from '../../data/nights';
import { useSaveRoute, useSavedRoutes } from '../../data/routes';
import { useOwnProfile } from '../../data/queries';
import { useMyId } from '../../lib/auth';
import { NightSocial } from '../../night/Social';
import { NightCard } from '../../share/cards';
import { ShareButton } from '../../share/ShareButton';
import { color, radius, space } from '../../theme';
import { Button, Chip, Screen, Text, TextField, TopBar } from '../../ui';

export default function NightScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const night = useNight(id);

  return (
    <Screen>
      <TopBar fallback="/tu" />
      {night.data ? (
        <Entry night={night.data} />
      ) : night.isError ? (
        <View style={styles.block}>
          <Text tone="muted">no hemos podido traer esta noche.</Text>
          <Button variant="ghost" label="reintentar" onPress={() => void night.refetch()} />
        </View>
      ) : night.isPending && NightId.safeParse(id).success ? (
        <Text variant="title" tone="muted" accessibilityRole="none">
          …
        </Text>
      ) : (
        <Text tone="muted">esta noche no existe o no es para ti.</Text>
      )}
    </Screen>
  );
}

// Only the author shares a night: the photos are theirs to post.
function ShareNight({ night }: { night: NightPage }) {
  const me = useOwnProfile().data;
  const first = night.stops[0];
  const [loaded, setLoaded] = useState(!first);
  if (!me) return null;
  const share = nightShare(night, me.username);
  const title = nightDateLabel(night.nightOf);
  const card = (
    <NightCard photo={first?.urls.front ?? null} stamp={first ? filmStamp(first.at, night.timeZone) : title} title={title} onLoaded={() => setLoaded(true)} />
  );
  return <ShareButton label="compartir" name={`previa-noche-${night.nightOf}`} message={share.message} path={share.path} card={card} ready={loaded} />;
}

function Entry({ night }: { night: NightPage }) {
  const mine = useMyId() === night.owner;
  const route = routeLabel(night.stops);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text variant="title">{nightDateLabel(night.nightOf)}</Text>
      {route ? <Text>{route}</Text> : null}
      {mine ? <ShareNight night={night} /> : <SaveRoute night={night} />}

      {/* Numbered by what the viewer sees, so a stop hidden from them leaves no gap. */}
      <ScrollView horizontal contentContainerStyle={styles.reel} accessibilityLabel="carrete de la noche">
        {night.stops.map((stop, i) => (
          <View key={stop.id} style={styles.stop}>
            <View style={styles.frame}>
              <Image
                source={{ uri: stop.urls.front }}
                style={styles.front}
                resizeMode="cover"
                accessibilityLabel={`foto en ${stop.venue.name}`}
              />
              <Image source={{ uri: stop.urls.back }} style={styles.back} resizeMode="cover" />
              <Text variant="stamp" tone="accent" style={styles.stamp}>
                {stopTimeLabel(stop.at, night.timeZone)}
              </Text>
            </View>
            <Pressable accessibilityRole="link" onPress={() => router.push(`/venue/${stop.venue.id}`)}>
              <Text variant="label" tone="muted">
                {i + 1} · {stop.venue.name}
              </Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>

      <Text variant="stamp" tone="muted" accessibilityRole="header">
        con quién
      </Text>
      {mine ? (
        <Company night={night} />
      ) : night.companions.length === 0 ? (
        <Text tone="muted">sin acompañantes apuntados</Text>
      ) : (
        <View style={styles.chips}>
          {night.companions.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="link"
              onPress={() => router.push({ pathname: '/u/[handle]', params: { handle: c.username } })}
              hitSlop={space.sm}
            >
              <Text>@{c.username}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Text variant="stamp" tone="muted" accessibilityRole="header">
        reseña
      </Text>
      {mine ? (
        <Review night={night} />
      ) : (
        <Text tone={night.review ? 'text' : 'muted'}>{night.review || 'sin reseña'}</Text>
      )}

      <NightSocial night={night.id} owner={night.owner} />
    </ScrollView>
  );
}

function SaveRoute({ night }: { night: NightPage }) {
  const routes = useSavedRoutes();
  const save = useSaveRoute(night.id);
  const saved = routes.data?.some((r) => r.nightId === night.id) ?? false;
  return (
    <View style={styles.block}>
      {saved ? <Text tone="muted">ruta guardada en tus listas</Text> : null}
      <Button
        variant={saved ? 'ghost' : 'solid'}
        label={saved ? 'quitar de tus rutas' : 'guardar ruta'}
        onPress={() => save.mutate(!saved)}
        disabled={!routes.isSuccess || save.isPending}
      />
      {save.isError ? <Text tone="accent">no ha salido. prueba otra vez en un rato.</Text> : null}
      {routes.isError ? <Button variant="ghost" label="reintentar" onPress={() => void routes.refetch()} /> : null}
    </View>
  );
}

function Company({ night }: { night: NightPage }) {
  const friends = useFriends();
  const toggle = useToggleCompanion(night.id);
  const going = new Set(night.companions.map((c) => c.id));
  // A companion who is no longer a friend still shows, so the owner can take them off.
  const people = [...night.companions, ...(friends.data ?? []).filter((f) => !going.has(f.id))];

  if (people.length === 0) {
    return (
      <Text tone="muted">
        {friends.isPending ? '…' : 'cuando os sigáis mutuamente podrás apuntar con quién saliste.'}
      </Text>
    );
  }
  return (
    <View style={styles.block}>
      <View style={styles.chips}>
        {people.map((p) => (
          <Chip
            key={p.id}
            multi
            label={`@${p.username}`}
            chosen={going.has(p.id)}
            disabled={toggle.isPending}
            onPress={() => toggle.mutate({ user: p.id, going: !going.has(p.id) })}
          />
        ))}
      </View>
      {toggle.isError ? <Text tone="accent">no ha salido. prueba otra vez en un rato.</Text> : null}
    </View>
  );
}

function Review({ night }: { night: NightPage }) {
  const [text, setText] = useState(night.review);
  const save = useSaveNightReview(night.id);
  const blocked = save.error instanceof DataFailure && save.error.error.kind === 'blocked';
  const unchanged = text.trim() === night.review;

  return (
    <View style={styles.block}>
      <TextField
        value={text}
        onChangeText={(t) => {
          setText(t);
          if (save.isError || save.isSuccess) save.reset();
        }}
        placeholder="cómo fue la noche, en una frase"
        accessibilityLabel="reseña de la noche"
        testID="night-review"
        multiline
        maxLength={NIGHT_REVIEW_MAX}
      />
      {blocked ? <Text tone="accent">la reseña no pasa el filtro. sin etiquetas ni insultos.</Text> : null}
      {save.isError && !blocked ? <Text tone="accent">no ha salido. prueba otra vez en un rato.</Text> : null}
      {save.isSuccess && unchanged ? <Text tone="muted">reseña guardada</Text> : null}
      <Button
        label={save.isPending ? 'guardando…' : 'guardar reseña'}
        onPress={() => save.mutate(text)}
        disabled={save.isPending || unchanged}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.md, paddingBottom: space.xxl },
  block: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  reel: { gap: space.sm },
  stop: { width: 240, gap: space.xs },
  frame: { aspectRatio: 3 / 4, width: '100%', backgroundColor: color.line },
  front: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  back: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: '28%',
    aspectRatio: 3 / 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.text,
  },
  stamp: { position: 'absolute', right: space.sm, bottom: space.sm },
});
