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
