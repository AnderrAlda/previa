import {
  AMBIENCES,
  CROWD_AGES,
  DOOR_EASES,
  DRESS_CODES,
  EMPTY_RATING_FORM,
  MUSIC_GENRES,
  CheckinId,
  DataFailure,
  MAX_GENRES,
  parseRatingForm,
  t,
  toggleGenre,
  type RatingField,
  type RatingForm,
} from '@previa/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  AMBIENCE_LABEL,
  CROWD_AGE_LABEL,
  DOOR_EASE_LABEL,
  DRESS_CODE_LABEL,
  GENRE_LABEL,
  NIGHT_HOURS,
  hourLabel,
} from '../../check-in/labels';
import { useSaveRating } from '../../data/ratings';
import { color, space } from '../../theme';
import { Button, Chip, Screen, Text, TextField } from '../../ui';

// Test ids of the price inputs, kept as they have always been.
const BEER_ID = 'caña'; // i18n-ignore

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;


function Group({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <View style={styles.heading}>
        <Text variant="label" tone="muted" accessibilityRole="header">
          {title}
        </Text>
        {note ? (
          <Text variant="label" tone="muted">
            {note}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Choice<T extends string | number>({
  options,
  value,
  label,
  onPick,
}: {
  options: readonly T[];
  value: T | null;
  label: (option: T) => string;
  onPick: (option: T) => void;
}) {
  return (
    <View style={styles.chips}>
      {options.map((o) => (
        <Chip key={o} label={label(o)} chosen={o === value} onPress={() => onPick(o)} />
      ))}
    </View>
  );
}

function PriceField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (text: string) => void }) {
  return (
    <View style={styles.price}>
      <Text variant="label" tone="muted">
        {label} €
      </Text>
      <TextField
        testID={`price-${id}`}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        placeholder="0"
        maxLength={6}
      />
    </View>
  );
}

export default function RateScreen() {
  const params = useLocalSearchParams<{ checkinId?: string; venueName?: string }>();
  const checkinId = CheckinId.safeParse(params.checkinId);
  const save = useSaveRating();
  const [form, setForm] = useState<RatingForm>(EMPTY_RATING_FORM);
  const [tried, setTried] = useState(false);
  // After a first attempt the list follows the form, so it empties as gaps are filled.
  const parsedForm = parseRatingForm(form);
  const missing = tried && !parsedForm.ok ? parsedForm.missing : [];
  const set = <K extends RatingField>(key: K, value: RatingForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  if (!checkinId.success) {
    return (
      <Screen edges={['top', 'bottom']}>
        <Text variant="title">{t.rate.noStopTitle}</Text>
        <Text tone="muted">{t.rate.noStopBody}</Text>
        <Button label={t.common.close} onPress={() => router.dismissTo('/')} />
      </Screen>
    );
  }

  const blocked = save.error instanceof DataFailure && save.error.error.kind === 'blocked';

  function submit() {
    setTried(true);
    if (!parsedForm.ok || !checkinId.success) return;
    save.mutate({ checkinId: checkinId.data, rating: parsedForm.value });
  }

  if (save.isSuccess) {
    return (
      <Screen edges={['top', 'bottom']}>
        <Text tone="muted" variant="label">
          {params.venueName}
        </Text>
        <Text variant="title">{t.rate.saved}</Text>
        <Button label={t.onboarding.done} onPress={() => router.dismissTo('/')} />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" onPress={() => router.dismissTo('/')} hitSlop={space.md} style={styles.close}>
            <Text tone="muted">{t.camera.later}</Text>
          </Pressable>
          <Text tone="muted" variant="label">
            {params.venueName}
          </Text>
          <Text variant="title">{t.rate.title}</Text>

          <Group title={t.rate.field.score}>
            <Choice options={SCORES} value={form.score} label={String} onPick={(v) => set('score', v)} />
          </Group>
          <Group title={t.rate.field.music} note={`${form.music.length}/${MAX_GENRES}`}>
            <View style={styles.chips}>
              {MUSIC_GENRES.map((g) => (
                <Chip
                  key={g}
                  multi
                  label={GENRE_LABEL[g]}
                  chosen={form.music.includes(g)}
                  onPress={() => set('music', toggleGenre(form.music, g))}
                />
              ))}
            </View>
          </Group>
          <Group title={t.rate.field.crowdAge}>
            <Choice options={CROWD_AGES} value={form.crowdAge} label={(o) => CROWD_AGE_LABEL[o]} onPick={(v) => set('crowdAge', v)} />
          </Group>
          <Group title={t.rate.prices}>
            <View style={styles.prices}>
              <PriceField id="copa" label={t.venue.drink} value={form.drink} onChange={(v) => set('drink', v)} />
              <PriceField id={BEER_ID} label={t.venue.beer} value={form.beer} onChange={(v) => set('beer', v)} />
              <PriceField id="entrada" label={t.venue.entry} value={form.entry} onChange={(v) => set('entry', v)} />
            </View>
          </Group>
          <Group title={t.rate.field.dressCode}>
            <Choice options={DRESS_CODES} value={form.dressCode} label={(o) => DRESS_CODE_LABEL[o]} onPick={(v) => set('dressCode', v)} />
          </Group>
          <Group title={t.rate.field.doorEase}>
            <Choice options={DOOR_EASES} value={form.doorEase} label={(o) => DOOR_EASE_LABEL[o]} onPick={(v) => set('doorEase', v)} />
          </Group>
          <Group title={t.rate.fillsAt}>
            <Choice options={NIGHT_HOURS} value={form.fillsAtHour} label={hourLabel} onPick={(v) => set('fillsAtHour', v)} />
          </Group>
          <Group title={t.rate.emptiesAt}>
            <Choice options={NIGHT_HOURS} value={form.emptiesAtHour} label={hourLabel} onPick={(v) => set('emptiesAtHour', v)} />
          </Group>
          <Group title={t.rate.field.ambience}>
            <Choice options={AMBIENCES} value={form.ambience} label={(o) => AMBIENCE_LABEL[o]} onPick={(v) => set('ambience', v)} />
          </Group>
          <Group title={t.rate.field.review} note={`${form.review.length}/500`}>
            <TextField
              testID="review"
              accessibilityLabel={t.rate.field.review}
              value={form.review}
              onChangeText={(value) => {
                set('review', value);
                if (blocked) save.reset();
              }}
              placeholder={t.rate.reviewPlaceholder}
              multiline
              maxLength={500}
            />
            {blocked ? (
              <Text tone="accent">{t.nightScreen.reviewBlocked}</Text>
            ) : null}
          </Group>

          {missing.length > 0 ? <Text tone="accent">{t.rate.missing(missing.map((f) => t.rate.field[f]))}</Text> : null}
          {save.isError && !blocked ? <Text tone="accent">{t.common.tryAgainLater}</Text> : null}
          <Button label={save.isPending ? t.nightScreen.saving : t.common.save} onPress={submit} disabled={save.isPending} />
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  body: { gap: space.md, paddingBottom: space.xl },
  close: { alignSelf: 'flex-start' },
  group: { gap: space.sm },
  heading: { flexDirection: 'row', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  prices: { flexDirection: 'row', gap: space.sm },
  price: { flex: 1, gap: space.xs },
});
