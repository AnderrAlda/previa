import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFollow, useUserPage, type UserPage } from '../../data/follows';
import { space } from '../../theme';
import { AUDIENCE_NOTE } from '../../lists/labels';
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

function Row({ title, visibility, onPress }: { title: string; visibility: keyof typeof AUDIENCE_NOTE; onPress?: () => void }) {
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
        venues.map((venue) => (
          <Row
            key={venue.id}
            title={venue.name}
            visibility={venue.visibility}
            onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id } })}
          />
        ))
      )}

      <Text variant="stamp" tone="muted">
        listas
      </Text>
      {lists.length === 0 ? (
        <Text tone="muted">ninguna a la vista.</Text>
      ) : (
        lists.map((list) => (
          <Row
            key={list.id}
            title={list.title}
            visibility={list.visibility}
            onPress={() => router.push({ pathname: '/lists/[id]', params: { id: list.id } })}
          />
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.md, paddingBottom: space.xxl },
  state: { gap: space.md },
  row: { gap: space.xs },
});
