import { describe, expect, it } from 'vitest';
import { SavedRoute, SavedRoutes } from './routes';

const night = {
  id: 'a0000000-0000-0000-0000-000000000001',
  night_of: '2026-12-05',
  owner: { username: 'noctambula' },
  stops: [
    { position: 3, venue: { id: 'b0000000-0000-0000-0000-000000000003', name: 'Sótano Nueve' } },
    { position: 1, venue: { id: 'b0000000-0000-0000-0000-000000000001', name: 'La Polilla Insomne' } },
  ],
};

describe('SavedRoute', () => {
  it('keeps the stops in route order', () => {
    const route = SavedRoute.parse({ night });
    expect(route).toEqual({
      nightId: night.id,
      nightOf: '2026-12-05',
      owner: 'noctambula',
      venues: ['La Polilla Insomne', 'Sótano Nueve'],
    });
  });

  it('drops a stop whose venue the viewer cannot see', () => {
    const route = SavedRoute.parse({ night: { ...night, stops: [...night.stops, { position: 2, venue: null }] } });
    expect(route?.venues).toEqual(['La Polilla Insomne', 'Sótano Nueve']);
  });

  it('is null when the night is no longer visible', () => {
    expect(SavedRoute.parse({ night: null })).toBeNull();
  });
});

describe('SavedRoutes', () => {
  it('leaves out the saves whose night went out of sight', () => {
    expect(SavedRoutes.parse([{ night }, { night: null }]).map((r) => r.owner)).toEqual(['noctambula']);
  });
});
