import { DataFailure, NIGHT_COMMENT_MAX, REACTION_LABEL, REACTIONS, reactionsOf, t, type NightComment, type NightId, type UserId } from '@previa/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useComment, useDeleteComment, useNightSocial, useReact } from '../data/social';
import { useMyId } from '../lib/auth';
import { space } from '../theme';
import { Avatar, Button, Chip, Text, TextField } from '../ui';

const openProfile = (username: string) => router.push({ pathname: '/u/[handle]', params: { handle: username } });
const reactionText = (r: keyof typeof REACTION_LABEL) => `${REACTION_LABEL[r].emoji} ${REACTION_LABEL[r].label}`;

// Who reacted and what they said. Never a count: you see people, not numbers.
export function NightSocial({ night, owner }: { night: NightId; owner: UserId }) {
  const me = useMyId();
  const social = useNightSocial(night);
  const mineNight = me === owner;

  if (social.isError) {
    return (
      <View style={styles.block}>
        <Text tone="muted">{t.night.reactionsError}</Text>
        <Button variant="ghost" label={t.common.retry} onPress={() => void social.refetch()} />
      </View>
    );
  }
  if (!social.data) return <Text tone="muted">…</Text>;
  const { mine, others } = reactionsOf(social.data.reactions, me);

  return (
    <>
      <Text variant="stamp" tone="muted" accessibilityRole="header">
        {t.night.reactions}
      </Text>
      {mineNight ? null : <ReactionPicker night={night} mine={mine} />}
      {others.length === 0 ? (
        <Text tone="muted">{mineNight ? t.night.nobodyYet : t.night.nobodyElse}</Text>
      ) : (
        <View style={styles.block}>
          {others.map((r) => (
            <Pressable
              key={r.person.id}
              style={styles.row}
              accessibilityRole="link"
              accessibilityLabel={t.night.reacted(r.person.username, REACTION_LABEL[r.reaction].label)}
              onPress={() => openProfile(r.person.username)}
            >
              <Avatar id={r.person.id} name={r.person.displayName} size="sm" />
              <Text style={styles.grow}>@{r.person.username}</Text>
              <Text>{reactionText(r.reaction)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Text variant="stamp" tone="muted" accessibilityRole="header">
        {t.night.comments}
      </Text>
      {social.data.comments.length === 0 ? <Text tone="muted">{t.night.noComments}</Text> : null}
      {social.data.comments.map((c) => (
        <Comment key={c.id} night={night} comment={c} removable={mineNight || c.author.id === me} />
      ))}
      <Write night={night} />
    </>
  );
}

function ReactionPicker({ night, mine }: { night: NightId; mine: keyof typeof REACTION_LABEL | null }) {
  const react = useReact(night);
  return (
    <View style={styles.block}>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t.night.yourReaction}>
        {REACTIONS.map((r) => (
          <Chip
            key={r}
            label={reactionText(r)}
            chosen={mine === r}
            disabled={react.isPending}
            // Tapping your reaction again takes it back.
            onPress={() => react.mutate(mine === r ? null : r)}
          />
        ))}
      </View>
      {react.isError ? <Text tone="accent">{t.common.tryAgainLater}</Text> : null}
    </View>
  );
}

function Comment({ night, comment, removable }: { night: NightId; comment: NightComment; removable: boolean }) {
  const remove = useDeleteComment(night);
  const who = `@${comment.author.username}`;
  return (
    <View style={styles.row}>
      <Avatar id={comment.author.id} name={comment.author.displayName} size="sm" />
      <View style={styles.grow}>
        <Pressable accessibilityRole="link" onPress={() => openProfile(comment.author.username)} hitSlop={space.xs}>
          <Text variant="label" tone="muted">
            {who}
          </Text>
        </Pressable>
        <Text>{comment.body}</Text>
        {remove.isError ? <Text tone="accent">{t.night.deleteFailed}</Text> : null}
      </View>
      {removable ? (
        <Button
          variant="ghost"
          label={t.night.delete}
          accessibilityLabel={t.night.deleteComment(who)}
          onPress={() => remove.mutate(comment.id)}
          disabled={remove.isPending}
        />
      ) : null}
    </View>
  );
}

function Write({ night }: { night: NightId }) {
  const [text, setText] = useState('');
  const comment = useComment(night);
  const blocked = comment.error instanceof DataFailure && comment.error.error.kind === 'blocked';
  return (
    <View style={styles.block}>
      <TextField
        value={text}
        onChangeText={(value) => {
          setText(value);
          if (comment.isError) comment.reset();
        }}
        placeholder={t.night.commentPlaceholder}
        accessibilityLabel={t.night.commentA11y}
        multiline
        maxLength={NIGHT_COMMENT_MAX}
      />
      {blocked ? <Text tone="accent">{t.night.commentBlocked}</Text> : null}
      {comment.isError && !blocked ? <Text tone="accent">{t.common.tryAgainLater}</Text> : null}
      <Button
        label={comment.isPending ? t.night.sending : t.night.send}
        onPress={() => comment.mutate(text, { onSuccess: () => setText('') })}
        disabled={comment.isPending || text.trim() === ''}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  grow: { flex: 1 },
});
