import { parseListDraft, VISIBILITIES, type List, type ListId, type ListProblem, type Visibility } from '@previa/core';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { VISIBILITY_HINT, VISIBILITY_LABEL } from '../check-in/labels';
import { ListFailure, useDeleteList, useSaveList } from '../data/lists';
import { color, radius, space } from '../theme';
import { Button, Screen, Text, TextField } from '../ui';
import { problemMessage } from './labels';

// One form for a new list and for editing one: `list` is present only when editing.
export function ListForm({ list }: { list?: List }) {
  const save = useSaveList(list?.id);
  const [title, setTitle] = useState(list?.title ?? '');
  const [description, setDescription] = useState(list?.description ?? '');
  const [visibility, setVisibility] = useState<Visibility>(list?.visibility ?? 'public');
  const [problem, setProblem] = useState<ListProblem | null>(null);

  async function submit() {
    const parsed = parseListDraft({ title, description, visibility });
    if (!parsed.ok) return setProblem(parsed.problem);
    setProblem(null);
    try {
      const id = await save.mutateAsync(parsed.value);
      if (list) router.back();
      else router.replace({ pathname: '/lists/[id]', params: { id } });
    } catch (e) {
      setProblem(e instanceof ListFailure ? e.problem : { kind: 'unknown' });
    }
  }

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.close} hitSlop={space.md}>
            <Text tone="muted">atrás</Text>
          </Pressable>
          <Text variant="title">{list ? 'editar lista' : 'una lista nueva'}</Text>
          <TextField testID="list-title" value={title} onChangeText={setTitle} placeholder="título" maxLength={80} />
          <TextField
            testID="list-description"
            value={description}
            onChangeText={setDescription}
            placeholder="de qué va (opcional)"
            maxLength={500}
            multiline
          />
          <Text variant="label" tone="muted">
            quién la ve
          </Text>
          {VISIBILITIES.map((v) => {
            const hint = VISIBILITY_HINT[v];
            return (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityState={{ checked: v === visibility }}
                onPress={() => setVisibility(v)}
                style={[styles.option, v === visibility && styles.chosen]}
              >
                <View style={styles.optionText}>
                  <Text tone={v === visibility ? 'text' : 'muted'}>{VISIBILITY_LABEL[v]}</Text>
                  {hint ? (
                    <Text variant="label" tone="muted">
                      {hint}
                    </Text>
                  ) : null}
                </View>
                {hint ? <Feather name="lock" size={16} color={color.muted} accessibilityLabel="secreto" /> : null}
              </Pressable>
            );
          })}
          <Button label={list ? 'guardar' : 'crear lista'} onPress={() => void submit()} disabled={save.isPending} />
          {problem ? <Text tone="accent">{problemMessage(problem)}</Text> : null}
          {list ? <DeleteList id={list.id} /> : null}
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function DeleteList({ id }: { id: ListId }) {
  const remove = useDeleteList(id);
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button variant="ghost" label="borrar lista" onPress={() => setAsking(true)} />;
  return (
    <View style={styles.confirm}>
      <Text tone="muted">se borra con todos sus sitios.</Text>
      <Button
        label="sí, borrar"
        disabled={remove.isPending}
        onPress={() => remove.mutate(undefined, { onSuccess: () => router.dismissTo('/listas') })}
      />
      <Button variant="ghost" label="mejor no" onPress={() => setAsking(false)} />
      {remove.isError ? <Text tone="accent">no ha salido. prueba otra vez en un rato.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  body: { gap: space.md, paddingBottom: space.xl },
  close: { alignSelf: 'flex-start' },
  option: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
    borderRadius: radius.sm,
  },
  optionText: { flex: 1, gap: space.xs, paddingVertical: space.sm },
  chosen: { borderColor: color.text },
  confirm: { gap: space.sm },
});
