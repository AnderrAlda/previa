import { describe, expect, it } from 'vitest';
import { closeBy, mapFrame, MapZone, spreadLabels, ZONE_SELECT } from './map';

const SOL = { lat: 40.4168, lng: -3.7038 };
const MALASANA = { lat: 40.426, lng: -3.7045 };
const CHUECA = { lat: 40.4225, lng: -3.6972 };
const LAVAPIES = { lat: 40.4088, lng: -3.701 };

describe('mapFrame', () => {
  it('has nothing to frame without points', () => {
    expect(mapFrame([], 1)).toBeNull();
  });

  it('puts a lone point in the middle', () => {
    expect(mapFrame([SOL], 0.75)!(SOL)).toEqual({ x: 0.5, y: 0.5 });
  });

  it('puts north up and east right', () => {
    const at = mapFrame([SOL, MALASANA, CHUECA, LAVAPIES], 0.75)!;
    expect(at(MALASANA).y).toBeLessThan(at(SOL).y);
    expect(at(LAVAPIES).y).toBeGreaterThan(at(SOL).y);
    expect(at(CHUECA).x).toBeGreaterThan(at(SOL).x);
  });

  it('keeps every point inside the margin', () => {
    const points = [SOL, MALASANA, CHUECA, LAVAPIES];
    const at = mapFrame(points, 0.75, 0.1)!;
    for (const p of points) {
      const { x, y } = at(p);
      expect(x).toBeGreaterThanOrEqual(0.1 - 1e-9);
      expect(x).toBeLessThanOrEqual(0.9 + 1e-9);
      expect(y).toBeGreaterThanOrEqual(0.1 - 1e-9);
      expect(y).toBeLessThanOrEqual(0.9 + 1e-9);
    }
  });

  it('keeps one scale on both axes, so the city is not stretched', () => {
    // Two points 1 km apart north-south and two 1 km apart east-west land the same distance apart.
    const kmLat = 1 / 111.32;
    const kmLng = kmLat / Math.cos((40.42 * Math.PI) / 180);
    const n = { lat: 40.42 + kmLat, lng: -3.7 };
    const s = { lat: 40.42, lng: -3.7 };
    const e = { lat: 40.42, lng: -3.7 + kmLng };
    const aspect = 0.75; // width / height
    const at = mapFrame([n, s, e], aspect)!;
    const ns = (at(s).y - at(n).y) * 1; // in heights
    const we = (at(e).x - at(s).x) * aspect; // widths converted to heights
    expect(we).toBeCloseTo(ns, 3);
  });
});

describe('MapZone', () => {
  it('reads a zone row', () => {
    const row = { id: 'd0000000-0000-0000-0000-000000000001', name: 'Sol', lat: 40.4168, lng: -3.7038 };
    expect(MapZone.parse(row)).toEqual({ id: row.id, name: 'Sol', at: SOL });
    expect(ZONE_SELECT).toBe('id, name, lat, lng');
  });
});

describe('closeBy', () => {
  const dots = [
    { id: 'a', x: 100, y: 100 },
    { id: 'b', x: 130, y: 100 },
    { id: 'c', x: 110, y: 105 },
    { id: 'd', x: 200, y: 100 },
  ];

  it('is the tapped dot first, then the ones under the same finger, nearest first', () => {
    expect(closeBy(dots, 0, 44).map((d) => d.id)).toEqual(['a', 'c', 'b']);
  });

  it('is only the tapped dot when nothing is near', () => {
    expect(closeBy(dots, 3, 44).map((d) => d.id)).toEqual(['d']);
  });

  it('is nothing for an index out of range', () => {
    expect(closeBy(dots, 9, 44)).toEqual([]);
  });
});

describe('spreadLabels', () => {
  const H = 16;
  it('leaves names that do not touch where they are', () => {
    const labels = [
      { x: 50, y: 40, width: 60 },
      { x: 200, y: 44, width: 60 },
      { x: 50, y: 100, width: 60 },
    ];
    expect(spreadLabels(labels, H)).toEqual([40, 44, 100]);
  });

  it('moves a name down until it clears the one above it', () => {
    const labels = [
      { x: 116, y: 200, width: 90 },
      { x: 155, y: 210, width: 70 },
    ];
    expect(spreadLabels(labels, H)).toEqual([200, 216]);
  });

  it('keeps clearing down a stack of names and answers in the order it was asked', () => {
    const labels = [
      { x: 100, y: 210, width: 80 },
      { x: 100, y: 200, width: 80 },
      { x: 100, y: 205, width: 80 },
    ];
    expect(spreadLabels(labels, H)).toEqual([232, 200, 216]);
  });

  it('does not move a name that only shares a column with another far apart', () => {
    const labels = [
      { x: 0, y: 200, width: 60 },
      { x: 60, y: 205, width: 60 },
    ];
    expect(spreadLabels(labels, H)).toEqual([200, 205]);
  });
});
