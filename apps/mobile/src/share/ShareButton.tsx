import { t } from '@previa/core';
import * as Linking from 'expo-linking';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { space } from '../theme';
import { Button, Sheet, Text } from '../ui';
import { shareImage } from './shareImage';
import { shareLink } from './shareLink';

type Props = {
  // What the button says ("share", "share your profile").
  label: string;
  // The file name of the image, without extension.
  name: string;
  // The words that travel with the link, and the app path it opens.
  message: string;
  path: string;
  // The picture for stories; it is what the image export captures.
  card: ReactNode;
  // False while the card still loads a photo, so the export never catches an empty frame.
  ready?: boolean;
};

type Status = 'idle' | 'busy' | 'copied' | 'failed';

const statusNote = (status: Status): string | null =>
  status === 'copied' ? t.share.copied : status === 'failed' ? t.common.tryAgain : null;

// A share button and its sheet: the card as an image, and a deep link into the app.
export function ShareButton({ label, name, message, path, card, ready = true }: Props) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const shot = useRef<ComponentRef<typeof View>>(null);
  const url = Linking.createURL(path);

  async function run(action: () => Promise<Status>) {
    setStatus('busy');
    try {
      setStatus(await action());
    } catch (e) {
      // Closing the share sheet without picking an app is not a failure.
      if (e instanceof Error && e.name === 'AbortError') return setStatus('idle');
      console.warn('share failed', e);
      setStatus('failed');
    }
  }

  const close = () => {
    setOpen(false);
    setStatus('idle');
  };

  return (
    <>
      <Button variant="ghost" label={label} onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={close} title={t.share.forStories}>
        <View ref={shot} collapsable={false} style={styles.card} testID="share-card">
          {card}
        </View>
        <Text variant="small" tone="muted" selectable accessibilityLabel={t.share.linkA11y(url)} numberOfLines={1}>
          {url}
        </Text>
        <View style={styles.actions}>
          <Button
            label={t.share.shareImage}
            disabled={status === 'busy' || !ready}
            onPress={() => void run(async () => (await shareImage(shot, name), 'idle'))}
          />
          <Button
            variant="ghost"
            label={t.share.shareLink}
            disabled={status === 'busy'}
            onPress={() => void run(async () => ((await shareLink(message, url)) === 'copied' ? 'copied' : 'idle'))}
          />
        </View>
        {statusNote(status) ? (
          <Text tone={status === 'failed' ? 'accent' : 'muted'} accessibilityLiveRegion="polite">
            {statusNote(status)}
          </Text>
        ) : null}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'center' },
  actions: { gap: space.sm },
});
