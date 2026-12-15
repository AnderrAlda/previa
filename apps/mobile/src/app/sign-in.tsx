import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { z } from 'zod';
import { supabase } from '../lib/supabase';
import { color, radius, space, type } from '../theme';
import { Button, Screen, Text } from '../ui';

const Email = z.email();
// Supabase sends 6 digits by default; projects can raise it up to 10.
const Code = z.string().regex(/^\d{6,10}$/);

type Step = { kind: 'welcome' } | { kind: 'email' } | { kind: 'code'; email: string };

// Three cards before the email: what previa is, in its own voice. Skippable from the first one.
const WELCOME = [
  { big: 'tu noche, parada a parada.', small: 'cada sitio, un check-in con dos fotos: lo que ves y tu cara.' },
  { big: 'sabe dónde está el ambiente.', small: 'música, gente y lo que cuesta, contado por quien estuvo. los locales pesan el doble.' },
  { big: 'tú decides quién lo ve.', small: 'cada noche, para todos, para tus seguidores o solo para quien elijas.' },
] as const;

function Welcome({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState(0);
  const card = WELCOME[page]!;
  const last = page === WELCOME.length - 1;
  return (
    <>
      <Text variant="label" tone="muted">
        previa
      </Text>
      <View style={styles.card}>
        <Text variant="display" accessibilityRole="header">
          {card.big}
        </Text>
        <Text tone="muted">{card.small}</Text>
      </View>
      <View style={styles.dots} accessible accessibilityRole="image" accessibilityLabel={`${page + 1} de ${WELCOME.length}`}>
        {WELCOME.map((_, i) => (
          <View key={i} style={[styles.dot, i === page && styles.dotOn]} />
        ))}
      </View>
      <Button label={last ? 'empezar' : 'siguiente'} onPress={() => (last ? onDone() : setPage(page + 1))} />
      <Button variant="ghost" label="ya tengo cuenta" onPress={onDone} />
    </>
  );
}

// On a verified code supabase emits SIGNED_IN; the root layout's guard then
// swaps this screen for onboarding or the tabs. Nothing here navigates.
export default function SignInScreen() {
  const [step, setStep] = useState<Step>({ kind: 'welcome' });
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(task: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    setError(await task());
    setBusy(false);
  }

  const sendCode = () =>
    run(async () => {
      const email = Email.safeParse(value.trim().toLowerCase());
      if (!email.success) return 'ese email no parece un email.';
      const { error } = await supabase.auth.signInWithOtp({
        email: email.data,
        options: { shouldCreateUser: true },
      });
      if (error) return 'no ha salido. prueba otra vez en un rato.';
      setStep({ kind: 'code', email: email.data });
      setValue('');
      return null;
    });

  const verify = (email: string) =>
    run(async () => {
      const token = Code.safeParse(value.trim());
      if (!token.success) return 'el código son solo números.';
      const { error } = await supabase.auth.verifyOtp({ email, token: token.data, type: 'email' });
      return error ? 'ese código no vale o ya ha caducado.' : null;
    });

  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen edges={['top', 'bottom']}>
        {/* Scrolls only when large text does not fit, instead of piling the text over the buttons. */}
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {step.kind === 'welcome' ? (
            <Welcome onDone={() => setStep({ kind: 'email' })} />
          ) : step.kind === 'email' ? (
            <>
              <Text variant="title">previa</Text>
              <Text tone="muted">dinos tu email y te mandamos un código. sin contraseñas.</Text>
              <TextInput
                style={styles.input}
                value={value}
                onChangeText={setValue}
                placeholder="tu@email.com"
                placeholderTextColor={color.muted}
                selectionColor={color.accent}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                keyboardAppearance="dark"
                textContentType="emailAddress"
                returnKeyType="send"
                onSubmitEditing={sendCode}
              />
              <Button label="mándame el código" onPress={sendCode} disabled={busy} />
            </>
          ) : (
            <>
              <Text variant="title">previa</Text>
              <Text tone="muted">te ha llegado un código a {step.email}.</Text>
              <TextInput
                style={styles.input}
                value={value}
                onChangeText={setValue}
                placeholder="código"
                placeholderTextColor={color.muted}
                selectionColor={color.accent}
                autoComplete="one-time-code"
                keyboardType="number-pad"
                keyboardAppearance="dark"
                textContentType="oneTimeCode"
                maxLength={10}
              />
              <Button label="entrar" onPress={() => verify(step.email)} disabled={busy} />
              <Button
                variant="ghost"
                label="otro email"
                onPress={() => {
                  setStep({ kind: 'email' });
                  setValue('');
                  setError(null);
                }}
              />
            </>
          )}
          {error ? <Text tone="accent">{error}</Text> : null}
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  scroll: { flexGrow: 1, gap: space.md },
  card: { flex: 1, justifyContent: 'center', gap: space.md },
  dots: { flexDirection: 'row', gap: space.sm, alignSelf: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.line },
  dotOn: { backgroundColor: color.text },
  input: {
    ...type.body,
    color: color.text,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.muted,
    borderRadius: radius.sm,
  },
});
