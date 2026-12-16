import { listShare, parseItemNote, t, type List, type ListItem, type ListProblem } from '@previa/core';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KIND_LABEL } from '../../../check-in/labels';
import {
  ListFailure,
  useEditNote,
  useIsOwner,
  useList,
  useListOwner,
  useMoveItem,
  useRemoveItem,
} from '../../../data/lists';
import { coverOf, useVenueCovers } from '../../../data/search';
import { AUDIENCE_NOTE, problemMessage } from '../../../lists/labels';
import { ListCard } from '../../../share/cards';
import { ShareButton } from '../../../share/ShareButton';
import { color, radius, space } from '../../../theme';
import { Button, Screen, Text, TextField, TopBar, VenueThumb } from '../../../ui';

export default function ListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = useList(id);

  return (
    <Screen>
      <TopBar fallback="/listas" />
      {list.isError ? (
        <View style={styles.stack}>
          <Text tone="muted">{t.listView.error}</Text>
          <Button variant="ghost" label={t.common.retry} onPress={() => void list.refetch()} />
        </View>
      ) : list.isPending ? (
        <Text variant="title" tone="muted" accessibilityRole="none">
          …
        </Text>
      ) : list.data === null ? (
        <Text tone="muted">{t.listView.missing}</Text>
      ) : (
        <ListView list={list.data} />
      )}
    </Screen>
  );
}

function ListView({ list }: { list: List }) {
  const isOwner = useIsOwner(list);
  const owner = useListOwner(list.ownerId);
  const move = useMoveItem(list.id);
  const remove = useRemoveItem(list.id);
  // Best effort: a venue without a photo the viewer can see gets an empty film frame.
  const covers = useVenueCovers(list.items.map((item) => item.venue.id));
  // Reordering, removing and notes live behind "editar", so the list reads like a list and not a form.
  const [editing, setEditing] = useState(false);
  const note = AUDIENCE_NOTE[list.visibility];
  const failed = move.isError || remove.isError;

  return (
    <ScrollView contentContainerStyle={styles.stack}>
      <Text variant="title">{list.title}</Text>
      {list.description ? <Text>{list.description}</Text> : null}
      {owner.data ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/u/[handle]', params: { handle: owner.data.username } })}
          hitSlop={space.sm}
          style={styles.owner}
        >
          <Text tone="muted">{t.lists.by(owner.data.username)}</Text>
        </Pressable>
      ) : null}
      {note ? (
        <Text variant="label" tone="muted">
          {note}
        </Text>
      ) : null}
      {owner.data && !editing ? <ShareList list={list} owner={owner.data.username} /> : null}
      {isOwner ? (
        <View style={styles.actions}>
          <Button label={t.listView.addVenue} onPress={() => router.push({ pathname: '/lists/[id]/add', params: { id: list.id } })} />
          {editing ? (
            <>
              <Button
                variant="ghost"
                label={t.listView.editDetails}
                onPress={() => router.push({ pathname: '/lists/[id]/edit', params: { id: list.id } })}
              />
              <Button variant="ghost" label={t.listView.done} onPress={() => setEditing(false)} />
            </>
          ) : (
            <Button variant="ghost" label={t.listView.edit} onPress={() => setEditing(true)} />
          )}
        </View>
      ) : null}
      {failed ? <Text tone="accent">{t.common.tryAgain}</Text> : null}
      {list.items.length === 0 ? (
        <Text tone="muted">{isOwner ? t.listView.emptyOwner : t.listView.empty}</Text>
      ) : (
        list.items.map((item, i) => (
          <ItemRow
            key={item.venue.id}
            listId={list.id}
            item={item}
            cover={coverOf(covers, item.venue.id)}
            editing={isOwner && editing}
            first={i === 0}
            last={i === list.items.length - 1}
            onMove={(by) => move.mutate({ from: i, to: i + by })}
            onRemove={() => remove.mutate(item.venue.id)}
          />
        ))
      )}
    </ScrollView>
  );
}

function ShareList({ list, owner }: { list: List; owner: string }) {
  const share = listShare(list, owner);
  return <ShareButton label={t.listView.share} name="previa-lista" message={share.message} path={share.path} card={<ListCard share={share} />} />;
}

type RowProps = {
  listId: List['id'];
  item: ListItem;
  cover: string | null | undefined;
  editing: boolean;
  first: boolean;
  last: boolean;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
};

function ItemRow({ listId, item, cover, editing, first, last, onMove, onRemove }: RowProps) {
  const { venue } = item;
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.listView.see(venue.name)}
        onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id } })}
        style={({ pressed }) => [styles.venue, pressed && styles.pressed]}
      >
        <VenueThumb cover={cover} name={venue.name} style={styles.thumb} />
        <View style={styles.rowText}>
          <Text variant="headline" numberOfLines={2}>
            {venue.name}
          </Text>
          <Text variant="label" tone="muted">
            {KIND_LABEL[venue.kind]}
          </Text>
          {!editing && item.note ? <Text tone="muted">{item.note}</Text> : null}
        </View>
      </Pressable>
      {editing ? (
        <View style={styles.edit}>
          <View style={styles.editText}>
            <NoteEditor listId={listId} item={item} />
            <Pressable accessibilityRole="button" onPress={onRemove} hitSlop={space.sm} accessibilityLabel={t.listView.remove(venue.name)}>
              <Text variant="label" tone="muted">
                {t.listView.removeShort}
              </Text>
            </Pressable>
          </View>
          <View style={styles.moves}>
            <MoveButton icon="chevron-up" label={t.listView.up(venue.name)} disabled={first} onPress={() => onMove(-1)} />
            <MoveButton icon="chevron-down" label={t.listView.down(venue.name)} disabled={last} onPress={() => onMove(+1)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function MoveButton({ icon, label, disabled, onPress }: { icon: 'chevron-up' | 'chevron-down'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.move, disabled && styles.dim]}
    >
      <Feather name={icon} size={20} color={color.text} />
    </Pressable>
  );
}

function NoteEditor({ listId, item }: { listId: List['id']; item: ListItem }) {
  const edit = useEditNote(listId);
  const [draft, setDraft] = useState<string | null>(null);
  const [problem, setProblem] = useState<ListProblem | null>(null);

  async function save() {
    const parsed = parseItemNote(draft ?? '');
    if (!parsed.ok) return setProblem(parsed.problem);
    try {
      await edit.mutateAsync({ venueId: item.venue.id, note: parsed.value });
      setProblem(null);
      setDraft(null);
    } catch (e) {
      setProblem(e instanceof ListFailure ? e.problem : { kind: 'unknown' });
    }
  }

  if (draft === null) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.listView.noteOf(item.venue.name)}
        onPress={() => setDraft(item.note)}
        hitSlop={space.sm}
      >
        <Text tone="muted">{item.note || t.listView.addNote}</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.stack}>
      <TextField
        accessibilityLabel={t.listView.noteOf(item.venue.name)}
        value={draft}
        onChangeText={setDraft}
        placeholder={t.listView.notePlaceholder}
        maxLength={280}
        autoFocus
      />
      <Button label={t.listView.saveNote} onPress={() => void save()} disabled={edit.isPending} />
      <Button variant="ghost" label={t.listView.cancel} onPress={() => { setDraft(null); setProblem(null); }} />
      {problem ? <Text tone="accent">{problemMessage(problem)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  owner: { alignSelf: 'flex-start' },
  stack: { gap: space.md, paddingBottom: space.xxl },
  actions: { gap: space.sm },
  row: {
    gap: space.sm,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  venue: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  thumb: { width: 64, aspectRatio: 3 / 4, borderRadius: radius.sm, backgroundColor: color.raised },
  rowText: { flex: 1, gap: space.xs },
  pressed: { opacity: 0.8 },
  edit: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  editText: { flex: 1, gap: space.sm },
  moves: { gap: space.xs },
  move: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.3 },
});
