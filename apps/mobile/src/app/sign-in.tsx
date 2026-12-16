import { t } from '@previa/core';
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
const welcomeCards = () => t.signIn.welcome;

function Welcome({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState(0);
  const cards = welcomeCards();
  const card = cards[page]!;
  const last = page === cards.length - 1;
  return (
    <>
      <Text variant="label" tone="muted">
        {t.common.brand}
      </Text>
      <View style={styles.card}>
        <Text variant="display" accessibilityRole="header">
          {card.big}
        </Text>
        <Text tone="muted">{card.small}</Text>
      </View>
      <View style={styles.dots} accessible accessibilityRole="image" accessibilityLabel={t.signIn.pageOf(page + 1, cards.length)}>
        {cards.map((_, i) => (
          <View key={i} style={[styles.dot, i === page && styles.dotOn]} />
        ))}
      </View>
      <Button label={last ? t.signIn.start : t.signIn.next} onPress={() => (last ? onDone() : setPage(page + 1))} />
      <Button variant="ghost" label={t.signIn.haveAccount} onPress={onDone} />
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
      if (!email.success) return t.signIn.badEmail;
      const { error } = await supabase.auth.signInWithOtp({
        email: email.data,
        options: { shouldCreateUser: true },
      });
      if (error) return t.common.tryAgainLater;
      setStep({ kind: 'code', email: email.data });
      setValue('');
      return null;
    });

  const verify = (email: string) =>
    run(async () => {
      const token = Code.safeParse(value.trim());
      if (!token.success) return t.signIn.badCode;
      const { error } = await supabase.auth.verifyOtp({ email, token: token.data, type: 'email' });
      return error ? t.signIn.wrongCode : null;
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
              <Text variant="title">{t.common.brand}</Text>
              <Text tone="muted">{t.signIn.emailPrompt}</Text>
              <TextInput
                style={styles.input}
                value={value}
                onChangeText={setValue}
                placeholder={t.signIn.emailPlaceholder}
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
              <Button label={t.signIn.sendCode} onPress={sendCode} disabled={busy} />
            </>
          ) : (
            <>
              <Text variant="title">{t.common.brand}</Text>
              <Text tone="muted">{t.signIn.codeSent(step.email)}</Text>
              <TextInput
                style={styles.input}
                value={value}
                onChangeText={setValue}
                placeholder={t.signIn.codePlaceholder}
                placeholderTextColor={color.muted}
                selectionColor={color.accent}
                autoComplete="one-time-code"
                keyboardType="number-pad"
                keyboardAppearance="dark"
                textContentType="oneTimeCode"
                maxLength={10}
              />
              <Button label={t.signIn.enter} onPress={() => verify(step.email)} disabled={busy} />
              <Button
                variant="ghost"
                label={t.signIn.otherEmail}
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
