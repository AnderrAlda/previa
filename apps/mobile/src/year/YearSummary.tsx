import { nightDateLabel, t, type YearStats } from '@previa/core';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GENRE_LABEL } from '../check-in/labels';
import { color, radius, space } from '../theme';
import { Button, Text } from '../ui';
import { shareImage } from '../share/shareImage';

type Slide = { id: string; label: string; value: string; detail?: string | undefined; nightId?: string | undefined };

// The year in short screens: one number each, in the order you would tell it.
export function yearSlides(s: YearStats): Slide[] {
  return [
    {
      id: 'nights',
      label: t.year.out,
      value: t.year.nightsValue(s.nights),
      detail: t.year.venuesDetail(s.venues),
    },
    {
      id: 'top-venue',
      label: t.year.topVenue,
      value: s.topVenue?.name ?? t.year.noTopVenue,
      detail: s.topVenue ? t.year.topVenueNights(s.topVenue.nights) : t.year.noRepeat,
    },
    {
      id: 'top-genre',
      label: t.year.topGenre,
      value: s.topGenre ? GENRE_LABEL[s.topGenre] : t.year.noGenre,
      detail: s.topGenre ? undefined : t.year.noGenreDetail,
    },
    {
      id: 'longest-route',
      label: t.year.longestRoute,
      value: s.longestRoute?.stops.join(' → ') ?? '—',
      detail: s.longestRoute ? t.year.nightOf(nightDateLabel(s.longestRoute.nightOf)) : undefined,
      nightId: s.longestRoute?.nightId,
    },
  ];
}

export function YearSummary({ stats }: { stats: YearStats }) {
  const slides = yearSlides(stats);
  const [i, setI] = useState(0);
  const [share, setShare] = useState<'idle' | 'busy' | 'failed'>('idle');
  const card = useRef<ComponentRef<typeof View>>(null);
  const slide = slides[i]!;
  const go = (to: number) => {
    setI(to);
    setShare('idle');
  };

  async function onShare() {
    setShare('busy');
    try {
      await shareImage(card, `previa-${stats.year}-${slide.id}`, t.year.title);
      setShare('idle');
    } catch (e) {
      console.warn('share image failed', e);
      setShare('failed');
    }
  }

  return (
    <View style={styles.wrap}>
      {/* Story progress: one bar per slide, lit up to the one on screen. The count is in the card. */}
      <View style={styles.progress} aria-hidden>
        {slides.map((s, n) => (
          <View key={s.id} style={[styles.bar, n <= i && styles.barOn]} />
        ))}
      </View>
      <View style={styles.stage}>
        {/* The card is what the image shows: keep it self-contained, nothing interactive inside. */}
        <View
          ref={card}
          collapsable={false}
          style={styles.card}
          testID={`year-${slide.id}`}
          accessible
          accessibilityLabel={[t.year.position(stats.year, i + 1, slides.length), `${slide.label}: ${slide.value}`, slide.detail]
            .filter(Boolean)
            .join('. ')}
        >
          <View style={styles.head}>
            <Text variant="stamp" tone="accent">
              ● {stats.year}
            </Text>
            <Text variant="stamp" tone="muted">
              {i + 1}/{slides.length}
            </Text>
          </View>
          <View style={styles.body}>
            <Text variant="stamp" tone="muted">
              {slide.label}
            </Text>
            <Text variant="title" accessibilityRole="none" style={styles.value}>
              {slide.value}
            </Text>
            {slide.detail ? <Text tone="muted">{slide.detail}</Text> : null}
          </View>
          <Text variant="stamp" tone="muted">
            {t.year.footer}
          </Text>
        </View>
        {/* Tap the left third to go back, the rest to go on, as in a story. The buttons below do the same
            for a screen reader and the keyboard. */}
        <Pressable aria-hidden tabIndex={-1} accessible={false} style={styles.tapBack} onPress={() => i > 0 && go(i - 1)} />
        <Pressable
          aria-hidden
          tabIndex={-1}
          accessible={false}
          style={styles.tapNext}
          onPress={() => i < slides.length - 1 && go(i + 1)}
        />
      </View>

      {slide.nightId ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t.year.seeLongest}
          onPress={() => router.push(`/night/${slide.nightId}`)}
          hitSlop={space.sm}
        >
          <Text tone="muted">{t.year.seeNight}</Text>
        </Pressable>
      ) : null}

      <View style={styles.nav}>
        <Button variant="ghost" label={t.year.previous} onPress={() => go(i - 1)} disabled={i === 0} />
        <Button label={t.year.next} onPress={() => go(i + 1)} disabled={i === slides.length - 1} />
      </View>
      <Button variant="ghost" label={t.year.share} onPress={() => void onShare()} disabled={share === 'busy'} />
      {share === 'failed' ? (
        <Text tone="accent" accessibilityLiveRegion="polite" role="alert">
          {t.year.shareFailed}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: space.md },
  progress: { flexDirection: 'row', gap: space.xs },
  bar: { flex: 1, height: 3, borderRadius: radius.full, backgroundColor: color.raised },
  barOn: { backgroundColor: color.text },
  stage: { flex: 1, minHeight: 360 },
  card: {
    flex: 1,
    justifyContent: 'space-between',
    padding: space.xl,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between' },
  body: { gap: space.md },
  value: { fontSize: 48, lineHeight: 52 },
  tapBack: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '33%' },
  tapNext: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '67%' },
  nav: { flexDirection: 'row', gap: space.sm },
});
