import { yearStats } from '@previa/core';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useDiary } from '../../data/nights';
import { space } from '../../theme';
import { Button, Screen, Text, TopBar } from '../../ui';
import { YearSummary } from '../../year/YearSummary';

export default function YearScreen() {
  const param = useLocalSearchParams<{ year: string }>().year;
  const year = /^\d{4}$/.test(param ?? '') ? Number(param) : null;
  const diary = useDiary();
  const stats = year !== null && diary.data ? yearStats(diary.data, year) : null;

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar fallback="/tu" />
      <ScrollView contentContainerStyle={styles.story}>
        <Text variant="stamp" tone="muted" accessibilityRole="header">
          tu año de noche{year !== null ? ` · ${year}` : ''}
        </Text>
        {year === null ? (
          <Text tone="muted">ese año no existe.</Text>
        ) : stats ? (
          stats.nights > 0 ? (
            <YearSummary key={year} stats={stats} />
          ) : (
            <Text tone="muted">en {year} no saliste. o no lo apuntaste.</Text>
          )
        ) : diary.isError ? (
          <View style={styles.content}>
            <Text tone="muted">no hemos podido traer tus noches.</Text>
            <Button variant="ghost" label="reintentar" onPress={() => void diary.refetch()} />
          </View>
        ) : (
          <Text tone="muted">…</Text>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Grows to fill the screen; scrolls when the screen is short or the text large.
  story: { flexGrow: 1, gap: space.md, paddingBottom: space.md },
  content: { gap: space.md },
});
