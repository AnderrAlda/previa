import { router, useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';
import { useIsOwner, useList } from '../../../data/lists';
import { ListForm } from '../../../lists/ListForm';
import { space } from '../../../theme';
import { Screen, Text } from '../../../ui';

export default function EditListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = useList(id);
  const isOwner = useIsOwner(list.data);
  if (list.data && isOwner) return <ListForm list={list.data} />;
  return (
    <Screen>
      <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={space.md}>
        <Text tone="muted">atrás</Text>
      </Pressable>
      <Text tone="muted">{list.isPending ? '…' : 'esta lista no existe o no la puedes ver.'}</Text>
    </Screen>
  );
}
