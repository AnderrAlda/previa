import { yearStats } from '@previa/core';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useDiary } from '../../data/nights';
import { space } from '../../theme';
import { Button, Screen, Text } from '../../ui';
import { YearSummary } from '../../year/YearSummary';

export default function YearScreen() {
  const param = useLocalSearchParams<{ year: string }>().year;
  const year = /^\d{4}$/.test(param ?? '') ? Number(param) : null;
  const diary = useDiary();
  const stats = year !== null && diary.data ? yearStats(diary.data, year) : null;

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/tu'))}
        hitSlop={space.md}
      >
        <Text tone="muted">atrás</Text>
      </Pressable>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="title" accessibilityRole="header">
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
  content: { gap: space.md, paddingBottom: space.xxl },
});
