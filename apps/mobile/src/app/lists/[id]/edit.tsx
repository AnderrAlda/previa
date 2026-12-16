import { t } from '@previa/core';
import { useLocalSearchParams } from 'expo-router';
import { useIsOwner, useList } from '../../../data/lists';
import { ListForm } from '../../../lists/ListForm';
import { CloseButton, Screen, Text } from '../../../ui';

export default function EditListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = useList(id);
  const isOwner = useIsOwner(list.data);
  if (list.data && isOwner) return <ListForm list={list.data} />;
  return (
    <Screen>
      <CloseButton fallback="/listas" />
      <Text tone="muted">{list.isPending ? '…' : t.listView.missing}</Text>
    </Screen>
  );
}
