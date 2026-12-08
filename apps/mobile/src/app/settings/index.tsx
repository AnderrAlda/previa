import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { useGhostMode } from '../../data/presence';
import { space } from '../../theme';
import { Button, Screen, Text, Toggle } from '../../ui';

export default function SettingsScreen() {
  const { query, toggle } = useGhostMode();

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/tu'))}
        hitSlop={space.md}
      >
        <Text tone="muted">atrás</Text>
      </Pressable>
      <Text variant="title">ajustes</Text>
      <Toggle
        testID="ghost-switch"
        label="modo fantasma"
        on={query.data ?? false}
        disabled={query.data === undefined}
        onChange={(ghost) => toggle.mutate(ghost)}
      />
      <Text tone="muted">tus amigos dejan de ver por dónde andas, y lo último que publicaste se borra.</Text>
      {toggle.isError && <Text tone="accent">no se ha guardado. prueba otra vez.</Text>}
      {query.isError && <Button variant="ghost" label="reintentar" onPress={() => void query.refetch()} />}
      <Pressable
        testID="audience-link"
        accessibilityRole="button"
        onPress={() => router.push('/settings/audience')}
        style={styles.link}
      >
        <Text>tu gente</Text>
        <Text tone="muted">quién ve lo que marcas como secreto.</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { gap: space.xs, paddingVertical: space.md },
});
