import { localLabel, type UserId } from '@previa/core';
import { useLocalBadges } from '../data/locals';
import { LocalStamp } from '../ui';

// "local de madrid" under a profile's name; nothing while loading or for someone local nowhere.
export function ProfileLocalStamp({ userId }: { userId: UserId }) {
  const label = localLabel(useLocalBadges([userId]).data ?? []);
  return label === null ? null : <LocalStamp label={label} />;
}
