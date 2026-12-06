import type { VenueKind, Visibility } from '@previa/core';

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
