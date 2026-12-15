// Pure helpers for showing a person without a photo: initials and a stable colour.
// No imports, so the token tests can load this file in plain Node.

// "Lucía Vela" → "LV"; a handle such as "lucia.vela" or "@zoe" → its first letter.
export function initials(name: string): string {
  const words = name.replace(/^@/, '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return words
    .slice(0, 2)
    .map((w) => [...w][0]!.toLocaleUpperCase('es'))
    .join('');
}

// The same seed (a user id) always picks the same entry.
export function pick<T>(options: readonly T[], seed: string): T {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return options[(h >>> 0) % options.length]!;
}

// What a venue thumbnail shows: its newest photo, or, without one, the venue's initial
// stamped on an empty film frame ("Sala Quinqué" → "S"; a name with no letter → "?").
// `null` is a cover still loading: a bare frame, so a venue with a photo never flashes its initial.
export type VenueThumbContent = { photo: string } | { initial: string } | { initial: null };
export function venueThumb(cover: string | null | undefined, name: string): VenueThumbContent {
  if (cover === null) return { initial: null };
  if (cover) return { photo: cover };
  const first = name.match(/[\p{L}\p{N}]/u)?.[0];
  return { initial: first ? first.toLocaleUpperCase('es') : '?' };
}
