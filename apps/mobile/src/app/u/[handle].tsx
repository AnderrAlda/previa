import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFollow, useUserPage, type UserPage } from '../../data/follows';
import { space } from '../../theme';
import { Button, Screen, Text } from '../../ui';

const AUDIENCE_NOTE = { public: null, followers: 'solo seguidores', chosen: 'secreto' } as const;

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
        <Text variant="title" tone="muted">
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

function Row({ title, visibility }: { title: string; visibility: keyof typeof AUDIENCE_NOTE }) {
  const note = AUDIENCE_NOTE[visibility];
  return (
    <View style={styles.row}>
      <Text>{title}</Text>
      {note && (
        <Text variant="label" tone="muted">
          {note}
        </Text>
      )}
    </View>
  );
}

function UserProfile({ page }: { page: UserPage }) {
  const { profile, venues, lists, followers, following, followedByMe, isSelf } = page;
  const follow = useFollow();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text variant="title">{profile.displayName}</Text>
      <Text tone="muted">@{profile.username}</Text>
      <Text tone="muted">{profile.city.name.toLowerCase()}</Text>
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

      <Text variant="stamp" tone="muted">
        sitios
      </Text>
      {venues.length === 0 ? (
        <Text tone="muted">ninguno a la vista.</Text>
      ) : (
        venues.map((venue) => <Row key={venue.id} title={venue.name} visibility={venue.visibility} />)
      )}

      <Text variant="stamp" tone="muted">
        listas
      </Text>
      {lists.length === 0 ? (
        <Text tone="muted">ninguna a la vista.</Text>
      ) : (
        lists.map((list) => <Row key={list.id} title={list.title} visibility={list.visibility} />)
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.md, paddingBottom: space.xxl },
  state: { gap: space.md },
  row: { gap: space.xs },
});
