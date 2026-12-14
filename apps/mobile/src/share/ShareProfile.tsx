import { profileShare, type Profile } from '@previa/core';
import { ProfileCard } from './cards';
import { ShareButton } from './ShareButton';

export function ShareProfile({ profile, label }: { profile: Profile; label: string }) {
  const share = profileShare(profile.username);
  return (
    <ShareButton
      label={label}
      name={`previa-${profile.username}`}
      message={share.message}
      path={share.path}
      card={<ProfileCard id={profile.id} username={profile.username} name={profile.displayName} />}
    />
  );
}
