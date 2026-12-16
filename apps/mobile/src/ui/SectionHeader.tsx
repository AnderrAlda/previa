import { t } from '@previa/core';
import { Pressable, StyleSheet, View } from 'react-native';
import { size, space } from '../theme';
import { Text } from './Text';

// A section title (a heading for screen readers) with an optional "see all".
export function SectionHeader({ title, onSeeAll, seeAllLabel = t.common.seeAll }: { title: string; onSeeAll?: () => void; seeAllLabel?: string }) {
  return (
    <View style={styles.row}>
      <Text variant="headline" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {onSeeAll && (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${seeAllLabel}: ${title}`}
          onPress={onSeeAll}
          hitSlop={space.sm}
          style={styles.link}
        >
          <Text variant="small" tone="muted">
            {seeAllLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  title: { flex: 1 },
  link: { minHeight: size.touch, justifyContent: 'center' },
});
