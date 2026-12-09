import { describe, expect, it } from 'vitest';
import type { MusicGenre } from './enums';
import { profileStats, type StatsNight } from './stats';

// A hand-built night in Madrid (UTC+1 in December): stops are [local "HH:MM" on the night or the
// morning after, venue id, genres of your note there, if any].
type StopSpec = [hhmm: string, venue: string, music?: MusicGenre[]];
function night(nightOf: string, ...stops: StopSpec[]): StatsNight {
  return {
    nightOf,
    timeZone: 'Europe/Madrid',
    stops: stops.map(([hhmm, id, music]) => {
      const [h, m] = hhmm.split(':').map(Number) as [number, number];
      const day = new Date(`${nightOf}T00:00:00Z`);
      if (h < 12) day.setUTCDate(day.getUTCDate() + 1);
      day.setUTCHours(h - 1, m);
      return { at: day.toISOString(), venue: { id, name: id.toUpperCase() }, music: music ?? [] };
    }),
  };
}

describe('profileStats', () => {
  it('has nothing to say about an empty diary', () => {
    expect(profileStats([])).toEqual({ nights: 0, venues: 0, topVenue: null, topGenre: null, arrival: null });
  });

  it('ignores nights with no stops', () => {
    expect(profileStats([night('2026-12-01')]).nights).toBe(0);
  });

  it('counts nights and distinct venues', () => {
    const stats = profileStats([
      night('2026-12-01', ['23:00', 'polilla'], ['01:00', 'sotano']),
      night('2026-12-02', ['23:30', 'polilla'], ['00:30', 'polilla']),
    ]);
    expect(stats.nights).toBe(2);
    expect(stats.venues).toBe(2);
  });

  it('picks the venue of the most nights, not of the most check-ins', () => {
    const stats = profileStats([
      night('2026-12-01', ['23:00', 'polilla'], ['23:30', 'polilla'], ['00:00', 'polilla']),
      night('2026-12-02', ['23:00', 'sotano']),
      night('2026-12-03', ['23:00', 'sotano']),
    ]);
    expect(stats.topVenue).toEqual({ id: 'sotano', name: 'SOTANO', nights: 2 });
  });

  it('breaks a venue tie by the most recent night', () => {
    const stats = profileStats([
      night('2026-12-04', ['23:00', 'sotano']),
      night('2026-12-03', ['23:00', 'sotano']),
      night('2026-12-02', ['23:00', 'polilla']),
      night('2026-12-01', ['23:00', 'polilla']),
    ]);
    expect(stats.topVenue?.id).toBe('sotano');
  });

  it('breaks a full venue tie by id, whatever the diary order', () => {
    const a = night('2026-12-01', ['23:00', 'sotano'], ['01:00', 'polilla']);
    const b = night('2026-12-02', ['23:00', 'polilla'], ['01:00', 'sotano']);
    expect(profileStats([a, b]).topVenue?.id).toBe('polilla');
    expect(profileStats([b, a]).topVenue?.id).toBe('polilla');
  });

  it('has no repeated venue until one has two nights', () => {
    const stats = profileStats([night('2026-12-01', ['23:00', 'polilla']), night('2026-12-02', ['23:00', 'sotano'])]);
    expect(stats.topVenue).toBeNull();
  });

  it('picks the genre most often in your notes', () => {
    const stats = profileStats([
      night('2026-12-01', ['23:00', 'polilla', ['indie', 'rock']], ['01:00', 'sotano', ['techno']]),
      night('2026-12-02', ['23:00', 'polilla', ['indie']], ['01:00', 'sotano']),
    ]);
    expect(stats.topGenre).toBe('indie');
  });

  it('breaks a genre tie by the order of the genre list and has none without notes', () => {
    expect(profileStats([night('2026-12-01', ['23:00', 'a', ['rock', 'techno']])]).topGenre).toBe('techno');
    expect(profileStats([night('2026-12-01', ['23:00', 'a'])]).topGenre).toBeNull();
  });

  it('averages the first check-in of each night across midnight', () => {
    const stats = profileStats([
      night('2026-12-01', ['23:30', 'a'], ['03:00', 'b']),
      night('2026-12-02', ['00:30', 'a']),
    ]);
    expect(stats.arrival).toBe('00:00');
  });

  it('reads the arrival on the city clock and rounds to the minute', () => {
    const stats = profileStats([
      night('2026-12-01', ['22:00', 'a']),
      night('2026-12-02', ['22:01', 'a']),
      night('2026-12-03', ['22:01', 'a']),
    ]);
    expect(stats.arrival).toBe('22:01');
  });

  it('reads each night on its own city clock, summer time included', () => {
    const stats = profileStats([
      // 21:30Z is 23:30 in Madrid in July (UTC+2)...
      { nightOf: '2026-07-10', timeZone: 'Europe/Madrid', stops: [{ at: '2026-07-10T21:30:00Z', venue: { id: 'a', name: 'A' }, music: [] }] },
      // ...and 02:30Z is 23:30 the evening before in Buenos Aires (UTC-3).
      { nightOf: '2026-12-01', timeZone: 'America/Argentina/Buenos_Aires', stops: [{ at: '2026-12-02T02:30:00Z', venue: { id: 'b', name: 'B' }, music: [] }] },
    ]);
    expect(stats.arrival).toBe('23:30');
  });

  it('does not depend on the order of the stops', () => {
    const n = night('2026-12-01', ['01:00', 'b'], ['23:00', 'a']);
    expect(profileStats([n]).arrival).toBe('23:00');
  });
});
