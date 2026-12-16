import { t, type Profile } from '@previa/core';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ProfileLocalStamp } from '../locals/ProfileLocalStamp';
import { space } from '../theme';
import { Avatar, Badge, Text } from '../ui';

// Who this is, at a glance: the face, the name, the city, the badges earned and who follows them.
// `counts` is missing while it loads; `children` are the actions (follow, share…).
export function ProfileHeader({
  profile,
  counts,
  badges = [],
  children,
}: {
  profile: Profile;
  counts?: { followers: number; following: number } | undefined;
  badges?: readonly string[];
  children?: ReactNode;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Avatar id={profile.id} name={profile.displayName} size="lg" />
        <View style={styles.names}>
          <Text variant="title" accessibilityRole="header">
            {profile.displayName}
          </Text>
          <View style={styles.handle}>
            <Text tone="muted">@{profile.username}</Text>
            <Text tone="muted">· {profile.city.name.toLowerCase()}</Text>
          </View>
        </View>
      </View>
      <ProfileLocalStamp userId={profile.id} />
      {counts ? (
        <Text>
          {counts.followers} {t.profile.followers(counts.followers)} · {counts.following} {t.profile.following}
        </Text>
      ) : null}
      {badges.length > 0 ? (
        // The badge board further down reads them out; here they are only for the eye.
        <View style={styles.badges} aria-hidden>
          {badges.map((title, i) => (
            <Badge key={title} label={title} icon="star" tone={i === 0 ? 'accent' : 'outline'} />
          ))}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  // With large text the names drop under the face rather than breaking a word letter by letter.
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  names: { flex: 1, minWidth: 120, gap: space.xs },
  handle: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
