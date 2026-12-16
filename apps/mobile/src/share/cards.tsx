import { t, type ListShare } from '@previa/core';
import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { color, radius, space } from '../theme';
import { Avatar, Icon, Text } from '../ui';

// Story-shaped (9:16) pictures for the share sheet. Black, one accent, the name small in the top corner and the stamp in the bottom one.

function Frame({ children, label }: { children: ReactNode; label: string }) {
  return (
    <View style={styles.frame} accessible accessibilityRole="image" accessibilityLabel={label}>
      {children}
      <Text variant="label" tone="muted" style={styles.logo}>
        {t.common.brand}
      </Text>
    </View>
  );
}

// The first photo of the night with the film-camera date burnt into the corner.
type NightCardProps = { photo: string | null; stamp: string; title: string; onLoaded?: () => void };

export function NightCard({ photo, stamp, title, onLoaded }: NightCardProps) {
  return (
    <Frame label={`${title}, ${stamp}`}>
      {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" onLoad={onLoaded} onError={onLoaded} /> : null}
      <View style={styles.bottom}>
        <Text variant="stamp" tone="accent">
          {stamp}
        </Text>
      </View>
    </Frame>
  );
}

// A public list shows its places; any other shows only the padlock and the hook.
export function ListCard({ share }: { share: ListShare }) {
  const label = [share.title, ...share.lines].join('. ');
  return (
    <Frame label={label}>
      <View style={styles.body}>
        {share.locked ? <Icon name="secret" size={32} tone="accent" label={t.share.lock} /> : null}
        <Text variant="headline">{share.title}</Text>
        {share.lines.map((line, i) => (
          <Text key={i} variant="small" tone={share.locked ? 'muted' : 'text'}>
            {share.locked ? line : `${i + 1}. ${line}`}
          </Text>
        ))}
        {share.more > 0 ? (
          <Text variant="small" tone="muted">
            {t.share.more(share.more)}
          </Text>
        ) : null}
      </View>
    </Frame>
  );
}

export function ProfileCard({ id, username, name }: { id: string; username: string; name: string }) {
  return (
    <Frame label={t.share.profileMessage(username)}>
      <View style={[styles.body, styles.center]}>
        <Avatar id={id} name={name} size="lg" />
        <Text variant="headline">@{username}</Text>
      </View>
    </Frame>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 180,
    height: 320,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: color.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
  },
  body: { flex: 1, padding: space.md, gap: space.sm, justifyContent: 'center' },
  center: { alignItems: 'center' },
  bottom: { position: 'absolute', right: space.sm, bottom: space.sm },
  logo: { position: 'absolute', left: space.sm, top: space.sm },
});
