import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { color, radius, space } from '../theme';
import { Text } from './Text';

// A check-in photo with the film-roll date stamp in the corner, e.g. "'26 12 13  02:14".
export function PhotoCard({
  source,
  stamp,
  label,
  aspect = 3 / 4,
  onPress,
}: {
  // A remote photo is `{ uri }`; null shows the empty frame while it loads or when it is gone.
  source: ImageSourcePropType | null;
  stamp?: string;
  label: string;
  aspect?: number;
  onPress?: () => void;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={stamp ? `${label}, ${stamp}` : label}
      style={({ pressed }) => [styles.frame, { aspectRatio: aspect }, pressed && styles.pressed]}
    >
      {source ? <Image source={source} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <View style={styles.empty} />}
      {stamp ? (
        <View style={styles.stamp}>
          <Text variant="stamp" tone="accent">
            {stamp}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.surface },
  empty: { flex: 1, backgroundColor: color.raised },
  // A dark backing keeps the orange stamp at AA over any photo.
  stamp: {
    position: 'absolute',
    right: space.sm,
    bottom: space.sm,
    paddingHorizontal: space.xs,
    borderRadius: radius.sm,
    backgroundColor: color.bg,
  },
  pressed: { opacity: 0.8 },
});
