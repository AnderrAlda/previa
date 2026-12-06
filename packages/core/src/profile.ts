import { z } from 'zod';
import { toDataError, type PgErrorLike } from './data';
import { CityId } from './ids';

// Mirrors the profiles checks in supabase/migrations/20261206000100_schema.sql.
export const Username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{3,30}$/)
  .brand<'Username'>();
export type Username = z.infer<typeof Username>;

export const NewProfile = z.object({
  username: Username,
  displayName: z.string().trim().min(1).max(50),
  homeCityId: CityId,
});
export type NewProfile = z.infer<typeof NewProfile>;
export type ProfileField = keyof NewProfile;

export type ProfileProblem =
  | { kind: 'invalid'; field: ProfileField }
  | { kind: 'taken' }
  | { kind: 'blocked'; field: 'username' | 'displayName' }
  // The row was already written, e.g. by a retry whose first response was lost.
  | { kind: 'exists' }
  | { kind: 'unknown' };

export type ParsedProfile =
  | { ok: true; profile: NewProfile }
  | { ok: false; problem: ProfileProblem };

export function parseNewProfile(input: {
  username: string;
  displayName: string;
  homeCityId: string | null;
}): ParsedProfile {
  const result = NewProfile.safeParse(input);
  if (result.success) return { ok: true, profile: result.data };
  const field = NewProfile.keyof().parse(result.error.issues[0]?.path[0]);
  return { ok: false, problem: { kind: 'invalid', field } };
}

export function profileInsertProblem(error: PgErrorLike): ProfileProblem {
  const e = toDataError(error);
  if (e.kind === 'conflict') {
    if (e.constraint === 'profiles_username_key') return { kind: 'taken' };
    if (e.constraint === 'profiles_pkey') return { kind: 'exists' };
  }
  if (e.kind === 'blocked') {
    if (e.column === 'username') return { kind: 'blocked', field: 'username' };
    if (e.column === 'display_name') return { kind: 'blocked', field: 'displayName' };
  }
  return { kind: 'unknown' };
}
