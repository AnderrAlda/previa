import { t, type Ambience, type CrowdAge, type DoorEase, type DressCode, type MusicGenre, type VenueKind, type Visibility } from '@previa/core';
import { live } from '../lib/live';

export const KIND_LABEL: Record<VenueKind, string> = live(() => t.checkIn.kind);

export const VISIBILITY_LABEL: Record<Visibility, string> = live(() => t.checkIn.visibility);

export const VISIBILITY_HINT: Record<Visibility, string | null> = live(() => t.checkIn.visibilityHint);

// 350 m under a kilometre (to the nearest 10), then 1,2 km (the decimal separator is the language's).
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  const km = meters / 1000;
  return `${(km < 10 ? km.toFixed(1) : String(Math.round(km))).replace('.', t.common.decimalSeparator)} km`;
}

export const GENRE_LABEL: Record<MusicGenre, string> = live(() => t.checkIn.genre);

export const CROWD_AGE_LABEL: Record<CrowdAge, string> = live(() => t.checkIn.crowdAge);

export const DRESS_CODE_LABEL: Record<DressCode, string> = live(() => t.checkIn.dressCode);

export const DOOR_EASE_LABEL: Record<DoorEase, string> = live(() => t.checkIn.doorEase);

export const AMBIENCE_LABEL: Record<Ambience, string> = live(() => t.checkIn.ambience);

export const NIGHT_HOURS = [20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6, 7] as const;
export const hourLabel = (hour: number) => t.common.hour(hour);
