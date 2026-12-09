import { nightDateLabel, type YearStats } from '@previa/core';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GENRE_LABEL } from '../check-in/labels';
import { color, radius, space } from '../theme';
import { Button, Text } from '../ui';
import { shareImage } from './shareImage';

type Slide = { id: string; label: string; value: string; detail?: string | undefined; nightId?: string | undefined };

// The year in short screens: one number each, in the order you would tell it.
export function yearSlides(s: YearStats): Slide[] {
  return [
    {
      id: 'nights',
      label: 'saliste',
      value: `${s.nights} ${s.nights === 1 ? 'noche' : 'noches'}`,
      detail: `por ${s.venues} ${s.venues === 1 ? 'sitio' : 'sitios distintos'}`,
    },
    {
      id: 'top-venue',
      label: 'el que más repetiste',
      value: s.topVenue?.name ?? 'ninguno',
      detail: s.topVenue ? `${s.topVenue.nights} noches` : 'no volviste a ningún sitio',
    },
    {
      id: 'top-genre',
      label: 'lo que más sonó',
      value: s.topGenre ? GENRE_LABEL[s.topGenre] : 'sin notas',
      detail: s.topGenre ? undefined : 'no dejaste notas de música',
    },
    {
      id: 'longest-route',
      label: 'tu ruta más larga',
      value: s.longestRoute?.stops.join(' → ') ?? '—',
      detail: s.longestRoute ? `la noche del ${nightDateLabel(s.longestRoute.nightOf)}` : undefined,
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
      await shareImage(card, `previa-${stats.year}-${slide.id}`);
      setShare('idle');
    } catch (e) {
      console.warn('share image failed', e);
      setShare('failed');
    }
  }

  return (
    <View style={styles.wrap}>
      {/* The card is what the image shows: keep it self-contained, nothing interactive inside. */}
      <View
        ref={card}
        collapsable={false}
        style={styles.card}
        testID={`year-${slide.id}`}
        accessible
        accessibilityLabel={[`${stats.year}, ${i + 1} de ${slides.length}`, `${slide.label}: ${slide.value}`, slide.detail]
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
          <Text variant="title" accessibilityRole="text" style={styles.value}>
            {slide.value}
          </Text>
          {slide.detail ? <Text tone="muted">{slide.detail}</Text> : null}
        </View>
        <Text variant="stamp" tone="muted">
          tu año de noche · previa
        </Text>
      </View>

      {slide.nightId ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="ver la noche de tu ruta más larga"
          onPress={() => router.push(`/night/${slide.nightId}`)}
          hitSlop={space.sm}
        >
          <Text tone="muted">ver esa noche</Text>
        </Pressable>
      ) : null}

      <View style={styles.nav}>
        <Button variant="ghost" label="anterior" onPress={() => go(i - 1)} disabled={i === 0} />
        <Button label="siguiente" onPress={() => go(i + 1)} disabled={i === slides.length - 1} />
      </View>
      <Button variant="ghost" label="compartir como imagen" onPress={() => void onShare()} disabled={share === 'busy'} />
      {share === 'failed' ? (
        <Text tone="accent" accessibilityLiveRegion="polite" role="alert">
          no ha salido la imagen. prueba otra vez.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  card: {
    aspectRatio: 4 / 5,
    justifyContent: 'space-between',
    padding: space.lg,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between' },
  body: { gap: space.sm },
  value: { fontSize: 36, lineHeight: 40 },
  nav: { flexDirection: 'row', gap: space.sm },
});
