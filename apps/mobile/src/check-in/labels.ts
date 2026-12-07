import type { Ambience, CrowdAge, DoorEase, DressCode, MusicGenre, VenueKind, Visibility } from '@previa/core';

export const KIND_LABEL: Record<VenueKind, string> = {
  bar: 'bar',
  cocktail_bar: 'coctelería',
  club: 'club',
  concert: 'concierto',
  rave: 'rave',
  party: 'fiesta',
  event: 'evento',
};

export const VISIBILITY_LABEL: Record<Visibility, string> = {
  public: 'público',
  followers: 'seguidores',
  chosen: 'elegidos',
};

export const VISIBILITY_HINT: Record<Visibility, string | null> = {
  public: null,
  followers: 'solo lo ven quienes te siguen',
  chosen: 'solo tu gente elegida',
};

// 350 m under a kilometre (to the nearest 10), then 1,2 km with a Spanish comma.
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  const km = meters / 1000;
  return `${(km < 10 ? km.toFixed(1) : String(Math.round(km))).replace('.', ',')} km`;
}

export const GENRE_LABEL: Record<MusicGenre, string> = {
  techno: 'techno',
  house: 'house',
  electronic: 'electrónica',
  indie: 'indie',
  rock: 'rock',
  pop: 'pop',
  commercial: 'comercial',
  reggaeton: 'reguetón',
  latin: 'latina',
  hiphop: 'hip hop',
  jazz: 'jazz',
  funk_soul: 'funk y soul',
  live: 'en directo',
  other: 'otra',
};

export const CROWD_AGE_LABEL: Record<CrowdAge, string> = {
  age_18_21: '18-21',
  age_22_25: '22-25',
  age_26_30: '26-30',
  age_31_35: '31-35',
  age_36_plus: '36 o más',
};

export const DRESS_CODE_LABEL: Record<DressCode, string> = {
  none: 'sin código',
  casual: 'informal',
  smart: 'arreglado',
};

export const DOOR_EASE_LABEL: Record<DoorEase, string> = {
  walk_in: 'se entra sin más',
  queue: 'cola',
  guest_list: 'lista',
};

export const AMBIENCE_LABEL: Record<Ambience, string> = {
  talk: 'para hablar',
  dance: 'para bailar',
  lose_yourself: 'para perderse',
};

export const NIGHT_HOURS = [20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6, 7] as const;
export const hourLabel = (hour: number) => `${hour}h`;
