import type { Ambience, CrowdAge, DoorEase, DressCode, MusicGenre } from './enums';
import type { CheckinId } from './ids';
import type { Database } from './database.types';
import { Rating } from './vibe';

// The draft behind the rating screen. Everything starts empty, prices are
// the euro text the user typed, and only parseRatingForm makes it a Rating.
export type RatingForm = {
  score: number | null;
  music: MusicGenre[];
  crowdAge: CrowdAge | null;
  drink: string;
  beer: string;
  entry: string;
  dressCode: DressCode | null;
  doorEase: DoorEase | null;
  fillsAtHour: number | null;
  emptiesAtHour: number | null;
  ambience: Ambience | null;
  review: string;
};
export type RatingField = keyof RatingForm;

export const EMPTY_RATING_FORM: RatingForm = {
  score: null,
  music: [],
  crowdAge: null,
  drink: '',
  beer: '',
  entry: '',
  dressCode: null,
  doorEase: null,
  fillsAtHour: null,
  emptiesAtHour: null,
  ambience: null,
  review: '',
};

export const MAX_GENRES = 3;

const EUROS = /^(\d+)(?:[.,](\d{1,2}))?$/;

// "8", "8,50" and "8.5" are euros; the result is cents. Anything else is null.
export function parseEuros(text: string): number | null {
  const match = EUROS.exec(text.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function toggleGenre(music: readonly MusicGenre[], genre: MusicGenre): MusicGenre[] {
  if (music.includes(genre)) return music.filter((g) => g !== genre);
  return music.length >= MAX_GENRES ? [...music] : [...music, genre];
}

export type ParsedRatingForm = { ok: true; value: Rating } | { ok: false; missing: RatingField[] };

const FORM_ORDER: readonly RatingField[] = [
  'score', 'music', 'crowdAge', 'drink', 'beer', 'entry',
  'dressCode', 'doorEase', 'fillsAtHour', 'emptiesAtHour', 'ambience', 'review',
];

const PATH_FIELD: Record<string, RatingField> = {
  score: 'score',
  'vibe.music': 'music',
  'vibe.crowdAge': 'crowdAge',
  'vibe.prices.drinkCents': 'drink',
  'vibe.prices.beerCents': 'beer',
  'vibe.prices.entryCents': 'entry',
  'vibe.door.dressCode': 'dressCode',
  'vibe.door.ease': 'doorEase',
  'vibe.peak.fillsAtHour': 'fillsAtHour',
  'vibe.peak.emptiesAtHour': 'emptiesAtHour',
  'vibe.ambience': 'ambience',
  review: 'review',
};

// Rating's own schema decides what is valid; this only shapes the form into it.
export function parseRatingForm(form: RatingForm): ParsedRatingForm {
  const result = Rating.safeParse({
    score: form.score,
    vibe: {
      music: form.music,
      crowdAge: form.crowdAge,
      prices: {
        drinkCents: parseEuros(form.drink),
        beerCents: parseEuros(form.beer),
        entryCents: parseEuros(form.entry),
      },
      door: { dressCode: form.dressCode, ease: form.doorEase },
      peak: { fillsAtHour: form.fillsAtHour, emptiesAtHour: form.emptiesAtHour },
      ambience: form.ambience,
    },
    review: form.review,
  });
  if (result.success) return { ok: true, value: result.data };
  const bad = new Set(result.error.issues.map((i) => PATH_FIELD[i.path.join('.')]));
  return { ok: false, missing: FORM_ORDER.filter((f) => bad.has(f)) };
}

export function ratingRow(checkinId: CheckinId, rating: Rating): Database['public']['Tables']['ratings']['Insert'] {
  const { vibe } = rating;
  return {
    checkin_id: checkinId,
    score: rating.score,
    music: vibe.music,
    crowd_age: vibe.crowdAge,
    drink_cents: vibe.prices.drinkCents,
    beer_cents: vibe.prices.beerCents,
    entry_cents: vibe.prices.entryCents,
    dress_code: vibe.door.dressCode,
    door_ease: vibe.door.ease,
    fills_at_hour: vibe.peak.fillsAtHour,
    empties_at_hour: vibe.peak.emptiesAtHour,
    ambience: vibe.ambience,
    review: rating.review,
  };
}
