import { Feather } from '@expo/vector-icons';
import { lockedNote, type Locked } from '@previa/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFollow, useUserPage, type UserPage } from '../../data/follows';
import { color, space } from '../../theme';
import { AUDIENCE_NOTE } from '../../lists/labels';
import { ProfileLocalStamp } from '../../locals/ProfileLocalStamp';
import { Reveal } from '../../secret/Reveal';
import { Button, Screen, Text } from '../../ui';

export default function UserScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const page = useUserPage(handle);

  return (
    <Screen>
      {router.canGoBack() && (
        <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={space.md}>
          <Text tone="muted">atrás</Text>
        </Pressable>
      )}
      {page.isError ? (
        <View style={styles.state}>
          <Text tone="muted">no hemos podido traer este perfil.</Text>
          <Button variant="ghost" label="reintentar" onPress={() => void page.refetch()} />
        </View>
      ) : page.isPending ? (
        <Text variant="title" tone="muted" accessibilityRole="none">
          …
        </Text>
      ) : page.data === null ? (
        <Text tone="muted">no hay nadie con ese nombre.</Text>
      ) : (
        <UserProfile page={page.data} />
      )}
    </Screen>
  );
}

function Row({
  title,
  visibility,
  onPress,
}: {
  title: string;
  visibility: keyof typeof AUDIENCE_NOTE;
  onPress?: () => void;
}) {
  const note = AUDIENCE_NOTE[visibility];
  const Wrapper = onPress ? Pressable : View;
  return (
    <Wrapper style={styles.row} {...(onPress ? { accessibilityRole: 'button' as const, onPress } : {})}>
      <Text>{title}</Text>
      {note && (
        <Text variant="label" tone="muted">
          {note}
        </Text>
      )}
    </Wrapper>
  );
}

// The padlock for what you cannot see yet: a count, never a name.
function LockedRow({ kind, locked }: { kind: 'venues' | 'lists'; locked: Locked }) {
  const note = lockedNote(kind, locked);
  if (note === null) return null;
  return (
    <View testID={`locked-${kind}`} style={styles.locked}>
      <Feather name="lock" size={16} color={color.muted} accessibilityLabel="candado" />
      <Text tone="muted" style={styles.lockedText}>
        {note}
      </Text>
    </View>
  );
}

function UserProfile({ page }: { page: UserPage }) {
  const { profile, venues, lists, locked, followers, following, followedByMe, isSelf } = page;
  const follow = useFollow();
  // Rows that were not on screen last render are the ones a follow just unlocked.
  const ids = [...venues, ...lists].map((row) => row.id);
  const shown = useRef(new Set<string>(ids));
  useEffect(() => {
    shown.current = new Set(ids);
  });
  const fresh = (id: string) => !shown.current.has(id);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text variant="title">{profile.displayName}</Text>
      <Text tone="muted">@{profile.username}</Text>
      <Text tone="muted">{profile.city.name.toLowerCase()}</Text>
      <ProfileLocalStamp userId={profile.id} />
      <Text>
        {followers} {followers === 1 ? 'seguidor' : 'seguidores'} · {following} siguiendo
      </Text>
      {isSelf ? (
        <Text tone="muted">eres tú</Text>
      ) : (
        <View testID="follow-button">
          <Button
            variant={followedByMe ? 'ghost' : 'solid'}
            label={followedByMe ? 'dejar de seguir' : 'seguir'}
            disabled={follow.isPending}
            onPress={() => follow.mutate({ userId: profile.id, follow: !followedByMe })}
          />
        </View>
      )}
      {follow.isError && <Text tone="muted">no ha salido. prueba otra vez.</Text>}

      <Text variant="stamp" tone="muted" accessibilityRole="header">
        sitios
      </Text>
      {venues.length === 0 && lockedNote('venues', locked.venues) === null ? (
        <Text tone="muted">ninguno a la vista.</Text>
      ) : (
        venues.map((venue) => (
          <Reveal key={venue.id} animate={fresh(venue.id)}>
            <Row
              title={venue.name}
              visibility={venue.visibility}
              onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id } })}
            />
          </Reveal>
        ))
      )}
      <LockedRow kind="venues" locked={locked.venues} />

      <Text variant="stamp" tone="muted" accessibilityRole="header">
        listas
      </Text>
      {lists.length === 0 && lockedNote('lists', locked.lists) === null ? (
        <Text tone="muted">ninguna a la vista.</Text>
      ) : (
        lists.map((list) => (
          <Reveal key={list.id} animate={fresh(list.id)}>
            <Row
              title={list.title}
              visibility={list.visibility}
              onPress={() => router.push({ pathname: '/lists/[id]', params: { id: list.id } })}
            />
          </Reveal>
        ))
      )}
      <LockedRow kind="lists" locked={locked.lists} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.md, paddingBottom: space.xxl },
  state: { gap: space.md },
  row: { gap: space.xs },
  locked: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  lockedText: { flex: 1 },
});
