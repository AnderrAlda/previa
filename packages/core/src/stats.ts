import { MUSIC_GENRES, type MusicGenre } from './enums';

// What the profile numbers need from a night: its date, its city's clock and its stops, each with
// the genres of your note there (empty when you left none). A diary Night fits.
export type StatsNight = {
  nightOf: string;
  timeZone: string;
  stops: readonly { at: string; venue: { id: string; name: string }; music: readonly MusicGenre[] }[];
};

export type ProfileStats = {
  nights: number; // nights with at least one check-in
  venues: number; // distinct venues ever
  topVenue: { id: string; name: string; nights: number } | null; // the venue of the most nights, 2 or more
  topGenre: MusicGenre | null; // the genre most often in your notes
  arrival: string | null; // mean time of each night's first check-in, "HH:MM" on the city clock
};

// Minutes past noon on the venue's wall, so a night reads 12:00 → 11:59 without a jump at midnight.
function minutesFromNoon(at: string, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZone })
    .formatToParts(new Date(at));
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return (get('hour') * 60 + get('minute') + 12 * 60) % (24 * 60);
}

function clock(fromNoon: number): string {
  const m = (fromNoon + 12 * 60) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function profileStats(diary: readonly StatsNight[]): ProfileStats {
  const out = diary.filter((n) => n.stops.length > 0);
  // venue id → nights there and the latest one, for the tie-break
  const venues = new Map<string, { name: string; nights: number; last: string }>();
  const genres = new Map<MusicGenre, number>();
  let arrivals = 0;

  for (const night of out) {
    for (const stop of night.stops) for (const g of stop.music) genres.set(g, (genres.get(g) ?? 0) + 1);
    for (const venue of new Map(night.stops.map((s) => [s.venue.id, s.venue])).values()) {
      const seen = venues.get(venue.id);
      venues.set(venue.id, {
        name: venue.name,
        nights: (seen?.nights ?? 0) + 1,
        last: seen && seen.last > night.nightOf ? seen.last : night.nightOf,
      });
    }
    arrivals += Math.min(...night.stops.map((s) => minutesFromNoon(s.at, night.timeZone)));
  }

  let topVenue: ProfileStats['topVenue'] = null;
  let topLast = '';
  for (const [id, v] of venues) {
    if (v.nights < 2) continue; // one night somewhere is not repeating it
    // Most nights, then the most recent night, then the id so the diary's order never decides.
    const tie = topVenue && v.nights === topVenue.nights;
    if (!topVenue || v.nights > topVenue.nights || (tie && (v.last > topLast || (v.last === topLast && id < topVenue.id)))) {
      topVenue = { id, name: v.name, nights: v.nights };
      topLast = v.last;
    }
  }

  let topGenre: MusicGenre | null = null;
  for (const g of MUSIC_GENRES) {
    if ((genres.get(g) ?? 0) > (topGenre ? genres.get(topGenre)! : 0)) topGenre = g;
  }

  return {
    nights: out.length,
    venues: venues.size,
    topVenue,
    topGenre,
    arrival: out.length ? clock(Math.round(arrivals / out.length)) : null,
  };
}
