import { z } from 'zod';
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

// What PostgREST returns when the insert fails. The content filter raises
// PV001 with detail {"column", "term"} (20261206000300_content_filter.sql).
export type InsertError = { code: string; message: string; details: string | null };

const BlockedDetail = z
  .string()
  .transform((text, ctx) => {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      ctx.addIssue({ code: 'custom', message: 'detail is not JSON' });
      return z.NEVER;
    }
  })
  .pipe(z.object({ column: z.enum(['username', 'display_name']) }));

export function profileInsertProblem(error: InsertError): ProfileProblem {
  if (error.code === '23505') {
    if (error.message.includes('profiles_username_key')) return { kind: 'taken' };
    if (error.message.includes('profiles_pkey')) return { kind: 'exists' };
  }
  if (error.code === 'PV001') {
    const detail = BlockedDetail.safeParse(error.details);
    if (detail.success) {
      return {
        kind: 'blocked',
        field: detail.data.column === 'username' ? 'username' : 'displayName',
      };
    }
  }
  return { kind: 'unknown' };
}
