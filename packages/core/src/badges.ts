import type { VenueKind } from './enums';

// What a badge needs from a night: its date, its city's clock and the route in check-in order
// (first stop first). A diary Night fits.
export type BadgeNight = {
  nightOf: string;
  timeZone: string;
  stops: readonly { at: string; venue: { id: string; kind: VenueKind } }[];
};

export type NightStats = {
  nights: number; // nights with at least one check-in
  clubClosings: number; // nights whose last stop is a club
  earlyNights: number; // nights whose first check-in is before 1 a.m. (an evening start counts)
  maxVenues: number; // most distinct venues in one night
  mostNightsAtOneVenue: number; // most distinct nights at the same venue
  breakfastCheckins: number; // check-ins from 6 to 11:59 in the morning
  mondayNights: number; // nights out on a Monday
};

// The hour on the venue's wall, 0-23.
function localHour(at: string, timeZone: string): number {
  const h = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(new Date(at));
  return Number(h);
}

export function nightStats(diary: readonly BadgeNight[]): NightStats {
  const out = diary.filter((n) => n.stops.length > 0);
  const nightsAt = new Map<string, number>();
  let clubClosings = 0;
  let earlyNights = 0;
  let maxVenues = 0;
  let breakfastCheckins = 0;
  let mondayNights = 0;

  for (const night of out) {
    const hours = night.stops.map((s) => localHour(s.at, night.timeZone));
    if (night.stops.at(-1)!.venue.kind === 'club') clubClosings++;
    // A night is read from its first check-in; from noon to 00:59 is "before 1".
    if (hours[0]! >= 12 || hours[0]! < 1) earlyNights++;
    const venues = new Set(night.stops.map((s) => s.venue.id));
    maxVenues = Math.max(maxVenues, venues.size);
    breakfastCheckins += hours.filter((h) => h >= 6 && h < 12).length;
    // night_of is a calendar date: read it in UTC so no device zone shifts the day.
    if (new Date(`${night.nightOf}T00:00:00Z`).getUTCDay() === 1) mondayNights++;
    for (const venue of venues) nightsAt.set(venue, (nightsAt.get(venue) ?? 0) + 1);
  }

  return {
    nights: out.length,
    clubClosings,
    earlyNights,
    maxVenues,
    mostNightsAtOneVenue: Math.max(0, ...nightsAt.values()),
    breakfastCheckins,
    mondayNights,
  };
}

export type Badge = {
  id: string;
  title: string; // what the profile shows once earned
  hint: string; // how to earn it, shown while locked
  earned: (stats: NightStats) => boolean;
};

// The registry. Order is the order on the profile; ids are stable, texts can change.
export const BADGES: readonly Badge[] = [
  { id: 'primera-noche', title: 'primera noche', hint: 'haz tu primer check-in', earned: (s) => s.nights >= 1 },
  {
    id: 'cerraste-10-discotecas',
    title: 'cerraste 10 discotecas',
    hint: 'acaba 10 noches en una discoteca',
    earned: (s) => s.clubClosings >= 10,
  },
  {
    id: 'nunca-antes-de-la-1',
    title: 'nunca antes de la 1',
    hint: '5 noches o más y ninguna empezada antes de la 1',
    earned: (s) => s.nights >= 5 && s.earlyNights === 0,
  },
  {
    id: 'cinco-sitios',
    title: 'cinco sitios, una noche',
    hint: 'haz check-in en 5 sitios la misma noche',
    earned: (s) => s.maxVenues >= 5,
  },
  {
    id: 'lo-de-siempre',
    title: 'ya te ponen lo de siempre',
    hint: 'vuelve al mismo sitio 5 noches',
    earned: (s) => s.mostNightsAtOneVenue >= 5,
  },
  {
    id: 'hasta-el-desayuno',
    title: 'hasta el desayuno',
    hint: 'haz check-in después de las 6 de la mañana',
    earned: (s) => s.breakfastCheckins >= 1,
  },
  { id: 'lunes', title: 'el lunes también es noche', hint: 'sal un lunes', earned: (s) => s.mondayNights >= 1 },
];

export function badgeBoard(diary: readonly BadgeNight[]): { earned: Badge[]; locked: Badge[] } {
  const stats = nightStats(diary);
  return {
    earned: BADGES.filter((b) => b.earned(stats)),
    locked: BADGES.filter((b) => !b.earned(stats)),
  };
}
