import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { color, size, space } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

type Props = {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  // A trailing control (a Button, a Toggle). Without one, a pressable row shows a chevron.
  action?: ReactNode;
  onPress?: () => void;
};

export function ListRow({ title, subtitle, leading, action, onPress }: Props) {
  const body = (
    <>
      {leading}
      <View style={styles.text}>
        <Text numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text variant="small" tone="muted" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </>
  );
  return (
    <View style={styles.row}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
          onPress={onPress}
          style={({ pressed }) => [styles.main, pressed && styles.pressed]}
        >
          {body}
          {!action && <Icon name="forward" tone="faint" />}
        </Pressable>
      ) : (
        <View style={styles.main}>{body}</View>
      )}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: size.touch + space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  text: { flex: 1, gap: 2 },
  pressed: { opacity: 0.6 },
});
