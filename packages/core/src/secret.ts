import { z } from 'zod';
import { UserId } from './ids';
import { Username } from './profile';

const count = z.number().int().nonnegative();

// How many of someone's rows are locked for the viewer, split by what unlocks them:
// following (`followers`) or being in their chosen audience (`chosen`). The rpc
// `locked_counts` returns one row, or none when signed out.
export const LockedCounts = z
  .array(
    z.object({
      venues_followers: count,
      venues_chosen: count,
      lists_followers: count,
      lists_chosen: count,
      nights_followers: count,
      nights_chosen: count,
    }),
  )
  .max(1)
  .transform(([row]) => ({
    venues: { followers: row?.venues_followers ?? 0, chosen: row?.venues_chosen ?? 0 },
    lists: { followers: row?.lists_followers ?? 0, chosen: row?.lists_chosen ?? 0 },
    nights: { followers: row?.nights_followers ?? 0, chosen: row?.nights_chosen ?? 0 },
  }));
export type LockedCounts = z.infer<typeof LockedCounts>;
export type Locked = LockedCounts['venues'];

const NOUN = {
  venues: { one: 'sitio', many: 'sitios', secret: ['secreto', 'secretos'], it: ['verlo', 'verlos'] },
  lists: { one: 'lista', many: 'listas', secret: ['secreta', 'secretas'], it: ['verla', 'verlas'] },
  nights: { one: 'noche', many: 'noches', secret: ['secreta', 'secretas'], it: ['verla', 'verlas'] },
} as const;

export function lockedNote(kind: keyof typeof NOUN, { followers, chosen }: Locked): string | null {
  const n = NOUN[kind];
  const noun = (k: number) => (k === 1 ? n.one : n.many);
  const plural = (k: number) => (k === 1 ? 0 : 1);
  const follow =
    followers > 0
      ? `${followers} ${noun(followers)} ${n.secret[plural(followers)]}. síguele para ${n.it[plural(followers)]}.`
      : null;
  if (chosen === 0) return follow;
  if (follow === null) return `${chosen} ${noun(chosen)} que solo enseña a su gente.`;
  return `${follow} y ${chosen} más que solo enseña a su gente.`;
}

// A person you could add to your chosen audience, embedded as `person:profiles!<fk>(...)`.
export const AUDIENCE_PERSON_SELECT = 'id, username, display_name';
export const AudiencePerson = z
  .object({ id: UserId, username: Username, display_name: z.string() })
  .transform(({ display_name, ...row }) => ({ ...row, displayName: display_name }));
export type AudiencePerson = z.infer<typeof AudiencePerson>;

// Your followers plus whoever is already in your audience (they may have stopped following),
// each once. The chosen ones go first so the list reads as "who sees it, then who could".
export function audienceCandidates<P extends { id: string; username: string }>(
  followers: P[],
  members: P[],
): (P & { chosen: boolean })[] {
  const chosen = new Set(members.map((m) => m.id));
  const byId = new Map<string, P>();
  for (const person of [...members, ...followers]) if (!byId.has(person.id)) byId.set(person.id, person);
  return [...byId.values()]
    .map((person) => ({ ...person, chosen: chosen.has(person.id) }))
    .sort((a, b) => Number(b.chosen) - Number(a.chosen) || a.username.localeCompare(b.username));
}
