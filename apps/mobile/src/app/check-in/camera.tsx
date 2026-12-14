import { CheckinId, UserId, VenueId } from '@previa/core';
import { CameraView, useCameraPermissions, type CameraCapturedPicture } from 'expo-camera';
import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DateStamp } from '../../check-in/DateStamp';
import { useSubmitCheckin } from '../../data/checkins';
import { useAuth } from '../../lib/auth';
import { color, radius, space } from '../../theme';
import { Button, Screen, Text } from '../../ui';

type Shot = Pick<CameraCapturedPicture, 'uri' | 'width' | 'height'>;

// The double photo is taken in one go: front first, then the camera flips
// and the back shot fires as soon as the back lens is ready. There is no
// gallery path anywhere; a shot only exists if this camera took it.
type Capture =
  | { phase: 'warming' }
  | { phase: 'aiming' }
  | { phase: 'front' }
  | { phase: 'back'; front: Shot; at: Date }
  | { phase: 'done'; front: Shot; back: Shot; at: Date }
  | { phase: 'failed' };

// The whole modal closes, not just this step: back to the tabs.
function leave() {
  router.dismissTo('/');
}

export default function CameraScreen() {
  const params = useLocalSearchParams<{ venueId?: string; venueName?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const name = params.venueName ?? '';
  const venueId = VenueId.safeParse(params.venueId);
  if (!venueId.success) return <Unreachable />;

  if (!permission) return <SafeAreaView style={styles.fill} />;
  if (!permission.granted) {
    return (
      <Screen edges={['top', 'bottom']}>
        <Close />
        <Text variant="title">la cámara</Text>
        <Text tone="muted" variant="label">
          {name}
        </Text>
        <Text tone="muted">sin cámara no hay check-in. solo fotos del momento, nada de galería.</Text>
        {permission.canAskAgain ? (
          <Button label="dar acceso" onPress={() => void requestPermission()} />
        ) : (
          <Button label="abrir ajustes" onPress={() => void Linking.openSettings()} />
        )}
      </Screen>
    );
  }
  return <Camera venueId={venueId.data} venueName={name} />;
}

function Unreachable() {
  return (
    <Screen edges={['top', 'bottom']}>
      <Close />
      <Text variant="title">sin sitio</Text>
      <Text tone="muted">elige primero dónde estás.</Text>
    </Screen>
  );
}

// Each lens normally answers in a second or two; past this the capture is given up.
const SHOT_TIMEOUT_MS = 12_000;

function Camera({ venueId, venueName }: { venueId: VenueId; venueName: string }) {
  const camera = useRef<CameraView>(null);
  const [capture, setCapture] = useState<Capture>({ phase: 'warming' });

  async function take(): Promise<Shot | null> {
    const cam = camera.current;
    if (!cam) return null;
    try {
      const { uri, width, height } = await cam.takePictureAsync({ quality: 0.8 });
      return { uri, width, height };
    } catch {
      return null;
    }
  }

  // Bumped per capture and on timeout, so a shot that lands late is dropped.
  const attempt = useRef(0);

  // A lens that never gets ready or a shot that never lands must not leave the screen
  // stuck mid-capture: after a while it fails and offers another go.
  const phase = capture.phase;
  useEffect(() => {
    if (phase !== 'warming' && phase !== 'front' && phase !== 'back') return;
    const timer = setTimeout(() => {
      attempt.current += 1;
      setCapture((c) => (c.phase === phase ? { phase: 'failed' } : c));
    }, SHOT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  async function shootFront() {
    const mine = ++attempt.current;
    setCapture({ phase: 'front' });
    const at = new Date();
    const front = await take();
    if (mine !== attempt.current) return;
    setCapture(front ? { phase: 'back', front, at } : { phase: 'failed' });
  }

  async function onReady() {
    if (capture.phase === 'warming') setCapture({ phase: 'aiming' });
    if (capture.phase !== 'back') return;
    const mine = attempt.current;
    const back = await take();
    if (mine !== attempt.current) return;
    setCapture(back ? { ...capture, phase: 'done', back } : { phase: 'failed' });
  }

  if (capture.phase === 'done') {
    return (
      <Review
        venueId={venueId}
        venueName={venueName}
        capture={capture}
        onRetake={() => setCapture({ phase: 'warming' })}
      />
    );
  }

  if (capture.phase === 'failed') {
    return (
      <Screen edges={['top', 'bottom']}>
        <Close />
        <Text variant="title">sin foto</Text>
        <Text tone="muted">la cámara no ha respondido. en el simulador no hay lente.</Text>
        <Button label="otra vez" onPress={() => setCapture({ phase: 'warming' })} />
      </Screen>
    );
  }

  const facing = capture.phase === 'back' ? 'back' : 'front';
  return (
    <View style={styles.fill}>
      {/* Keyed by lens so each flip remounts and fires onCameraReady again. */}
      <CameraView
        key={facing}
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing={facing}
        animateShutter={false}
        onCameraReady={() => void onReady()}
        onMountError={() => setCapture({ phase: 'failed' })}
      />
      <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
        <View style={styles.top}>
          <Close />
          <Text tone="muted" variant="label">
            {venueName}
          </Text>
        </View>
        <View style={styles.footer}>
          <Text tone="muted" variant="label">
            {capture.phase === 'back' ? 'ahora lo que ves' : 'primero tú, luego lo que ves'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="disparar"
            disabled={capture.phase !== 'aiming'}
            onPress={() => void shootFront()}
            style={({ pressed }) => [styles.shutter, (pressed || capture.phase !== 'aiming') && styles.dim]}
          >
            <View style={styles.shutterDot} />
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Review({
  venueId,
  venueName,
  capture,
  onRetake,
}: {
  venueId: VenueId;
  venueName: string;
  capture: Extract<Capture, { phase: 'done' }>;
  onRetake: () => void;
}) {
  const auth = useAuth();
  // Made once per capture: a retake remounts Review and gets a new id, so
  // retaking is off once a send started (its response may only be lost).
  const [id] = useState(() => CheckinId.parse(randomUUID()));
  const submit = useSubmitCheckin();

  if (submit.data) {
    return (
      <Screen edges={['top', 'bottom']}>
        <Text tone="muted" variant="label">
          {venueName}
        </Text>
        <Text variant="title">parada {submit.data.position} de la noche</Text>
        <Button
          label="puntuar"
          onPress={() =>
            router.replace({ pathname: '/check-in/rate', params: { checkinId: id, venueName } })
          }
        />
        <Button variant="ghost" label="luego" onPress={leave} />
      </Screen>
    );
  }

  function send() {
    if (!('session' in auth)) return;
    submit.mutate({
      id,
      owner: UserId.parse(auth.session.user.id),
      venueId,
      frontUri: capture.front.uri,
      backUri: capture.back.uri,
    });
  }

  return (
    <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
      <Text tone="muted" variant="label" style={styles.venue}>
        {venueName}
      </Text>
      <View style={styles.frames}>
        {[capture.front, capture.back].map((shot) => (
          <View key={shot.uri} style={styles.frame}>
            <Image source={{ uri: shot.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <DateStamp at={capture.at} />
          </View>
        ))}
      </View>
      {submit.isError && (
        <Text tone="muted" style={styles.venue}>
          no se ha subido. las fotos siguen aquí.
        </Text>
      )}
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button variant="ghost" label="repetir" disabled={!submit.isIdle} onPress={onRetake} />
        </View>
        <View style={styles.action}>
          <Button
            label={submit.isPending ? 'subiendo…' : submit.isError ? 'reintentar' : 'vale'}
            disabled={submit.isPending}
            onPress={send}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

function Close() {
  return (
    <Pressable accessibilityRole="button" onPress={leave} style={styles.close} hitSlop={space.md}>
      <Text tone="muted">cerrar</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  overlay: { flex: 1, justifyContent: 'space-between', padding: space.lg },
  top: { gap: space.xs },
  venue: { paddingHorizontal: space.lg, paddingTop: space.md },
  close: { alignSelf: 'flex-start' },
  footer: { alignItems: 'center', gap: space.md },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: radius.full,
    borderWidth: 3,
    borderColor: color.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterDot: { width: 24, height: 24, borderRadius: radius.full, backgroundColor: color.accent },
  dim: { opacity: 0.4 },
  frames: { flex: 1, gap: space.xs },
  frame: { flex: 1, backgroundColor: color.line, overflow: 'hidden' },
  actions: { flexDirection: 'row', gap: space.md, padding: space.lg },
  action: { flex: 1 },
});
