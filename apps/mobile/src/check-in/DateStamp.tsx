import { StyleSheet } from 'react-native';
import { space } from '../theme';
import { Text } from '../ui';

const pad = (n: number) => String(n).padStart(2, '0');

// Film-camera date imprint: '26 12 06  01:42 (year month day, local time).
export function formatStamp(at: Date): string {
  const yy = pad(at.getFullYear() % 100);
  return `'${yy} ${pad(at.getMonth() + 1)} ${pad(at.getDate())}  ${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

export function DateStamp({ at }: { at: Date }) {
  return (
    <Text variant="stamp" tone="accent" style={styles.stamp}>
      {formatStamp(at)}
    </Text>
  );
}

const styles = StyleSheet.create({
  stamp: { position: 'absolute', right: space.md, bottom: space.md },
});
