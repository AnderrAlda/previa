import { createHash } from 'node:crypto';

export type Rng = ReturnType<typeof rng>;

// Seeded PRNG (mulberry32): the demo world must come out the same on every run.
export function rng(seed: string) {
  let state = createHash('sha1').update(seed).digest().readUInt32LE(0);
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) throw new Error('pick from an empty list');
    return items[Math.floor(next() * items.length)]!;
  };
  const weightedPick = <T>(items: readonly T[], weights: readonly number[]): T => {
    let x = next() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < items.length; i++) if ((x -= weights[i]!) < 0) return items[i]!;
    return items[items.length - 1]!;
  };
  // Distinct items, each draw weighted, in draw order.
  const weightedSample = <T>(items: readonly T[], weight: (item: T) => number, count: number): T[] => {
    const left = [...items];
    const out: T[] = [];
    while (out.length < count && left.length > 0) {
      const item = weightedPick(left, left.map(weight));
      out.push(item);
      left.splice(left.indexOf(item), 1);
    }
    return out;
  };
  const sample = <T>(items: readonly T[], count: number): T[] => weightedSample(items, () => 1, count);
  return { next, int, pick, weightedPick, weightedSample, sample };
}
