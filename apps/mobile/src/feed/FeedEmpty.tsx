import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useFollow, useSuggestedPeople } from '../data/follows';
import { space } from '../theme';
import { Avatar, Button, EmptyState, ListRow, SectionHeader, screenPadding } from '../ui';

// Nothing from your people yet: say so, and offer people to follow.
export function FeedEmpty() {
  const people = useSuggestedPeople();
  const follow = useFollow();
  return (
    <View style={styles.box}>
      <EmptyState
        icon="people"
        title="aún no hay noches"
        body="cuando la gente que sigues haga check-in, lo verás aquí."
      />
      {people.data && people.data.length > 0 && (
        <View style={screenPadding}>
          <SectionHeader title="gente a la que seguir" />
          {people.data.map((p) => (
            <ListRow
              key={p.id}
              title={p.displayName}
              subtitle={`@${p.username}`}
              leading={<Avatar id={p.id} name={p.displayName} />}
              onPress={() => router.push({ pathname: '/u/[handle]', params: { handle: p.username } })}
              action={
                <Button
                  label="seguir"
                  accessibilityLabel={`seguir a ${p.displayName}`}
                  disabled={follow.isPending}
                  onPress={() => follow.mutate({ userId: p.id, follow: true })}
                />
              }
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: space.md } });
