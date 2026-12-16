import { t } from '@previa/core';
import { FlatList, StyleSheet, View } from 'react-native';
import { useAudience } from '../../data/audience';
import { space } from '../../theme';
import { BackButton, Button, Screen, Text, Toggle } from '../../ui';

// Your chosen audience: the only people who see what you mark "secreto".
export default function AudienceScreen() {
  const { query, toggle } = useAudience();

  return (
    <Screen>
      <BackButton fallback="/settings" />
      <Text variant="title">{t.audience.title}</Text>
      <Text tone="muted">{t.audience.body}</Text>
      {toggle.isError && <Text tone="accent">{t.settings.notSaved}</Text>}
      {query.isError ? (
        <View style={styles.state}>
          <Text tone="muted">{t.audience.error}</Text>
          <Button variant="ghost" label={t.common.retry} onPress={() => void query.refetch()} />
        </View>
      ) : query.isPending ? (
        <Text tone="muted">…</Text>
      ) : (
        <FlatList
          data={query.data}
          keyExtractor={(person) => person.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text tone="muted">{t.audience.empty}</Text>}
          renderItem={({ item }) => (
            <View>
              <Toggle
                testID={`audience-${item.username}`}
                label={item.displayName}
                on={item.chosen}
                onChange={(chosen) => toggle.mutate({ memberId: item.id, chosen })}
              />
              <Text variant="label" tone="muted">
                @{item.username}
              </Text>
            </View>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  state: { gap: space.md },
  list: { gap: space.md, paddingBottom: space.xxl },
});
