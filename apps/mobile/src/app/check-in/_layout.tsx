import { Stack } from 'expo-router';
import { color } from '../../theme';

export default function CheckInLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }} />;
}
