import { VENUE_KINDS, VISIBILITIES, parseNewVenue, type VenueKind, type VenueProblem, type Visibility } from '@previa/core';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { KIND_LABEL, VISIBILITY_HINT, VISIBILITY_LABEL } from '../../check-in/labels';
import { useOwnProfile } from '../../data/queries';
import { VenueFailure, useCreateVenue } from '../../data/venues';
import { useHere } from '../../lib/location';
import { color, radius, space, type } from '../../theme';
import { Button, Screen, Text } from '../../ui';

function message(problem: VenueProblem): string {
  switch (problem.kind) {
    case 'invalid':
      return 'ponle nombre al sitio, hasta 80 letras.';
    case 'blocked':
      return 'ese nombre no pasa el filtro. sin etiquetas ni insultos.';
    case 'unknown':
      return 'no ha salido. prueba otra vez en un rato.';
  }
}

export default function NewVenueScreen() {
  const params = useLocalSearchParams<{ name?: string }>();
  const city = useOwnProfile().data?.city;
  const here = useHere();
  const create = useCreateVenue();
  const [name, setName] = useState(params.name ?? '');
  const [kind, setKind] = useState<VenueKind>('bar');
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [problem, setProblem] = useState<VenueProblem | null>(null);

  async function save() {
    const parsed = parseNewVenue({ name, kind, visibility, cityId: city?.id ?? '', at: here });
    if (!parsed.ok) return setProblem(parsed.problem);
    setProblem(null);
    try {
      const venue = await create.mutateAsync(parsed.venue);
      router.replace({ pathname: '/check-in/camera', params: { venueId: venue.id, venueName: venue.name } });
    } catch (e) {
      setProblem(e instanceof VenueFailure ? e.problem : { kind: 'unknown' });
    }
  }

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.close} hitSlop={space.md}>
            <Text tone="muted">atrás</Text>
          </Pressable>
          <Text variant="title">un sitio nuevo</Text>
          <TextInput
            style={styles.input}
            testID="venue-name"
            value={name}
            onChangeText={setName}
            placeholder="nombre del sitio"
            placeholderTextColor={color.muted}
            selectionColor={color.accent}
            keyboardAppearance="dark"
            maxLength={80}
          />
          <Text variant="label" tone="muted">
            qué es
          </Text>
          <View style={styles.chips}>
            {VENUE_KINDS.map((k) => (
              <Pressable
                key={k}
                accessibilityRole="radio"
                accessibilityState={{ checked: k === kind }}
                onPress={() => setKind(k)}
                style={[styles.chip, k === kind && styles.chosen]}
              >
                <Text tone={k === kind ? 'text' : 'muted'}>{KIND_LABEL[k]}</Text>
              </Pressable>
            ))}
          </View>
          <Text variant="label" tone="muted">
            quién lo ve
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
          <Button label="crear sitio" onPress={() => void save()} disabled={create.isPending || !city} />
          {problem ? <Text tone="accent">{message(problem)}</Text> : null}
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  body: { gap: space.md, paddingBottom: space.xl },
  close: { alignSelf: 'flex-start' },
  input: {
    ...type.body,
    color: color.text,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.muted,
    borderRadius: radius.sm,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
    borderRadius: radius.sm,
  },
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
});
