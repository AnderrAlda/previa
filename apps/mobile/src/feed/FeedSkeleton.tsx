import { StyleSheet, View } from 'react-native';
import { space } from '../theme';
import { screenPadding, Skeleton } from '../ui';

// The shape of two cards while the first page loads.
export function FeedSkeleton() {
  return (
    <View style={styles.list} accessible accessibilityLabel="cargando">
      {[0, 1].map((i) => (
        <View key={i} style={styles.card}>
          <View style={[styles.author, screenPadding]}>
            <Skeleton width={28} height={28} round />
            <Skeleton width={120} height={14} />
          </View>
          <View style={styles.photo}>
            <Skeleton height={420} />
          </View>
          <View style={[styles.card, screenPadding]}>
            <Skeleton width="60%" height={20} />
            <Skeleton width="80%" height={14} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.xl },
  card: { gap: space.sm },
  author: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  photo: { marginHorizontal: space.sm },
});
