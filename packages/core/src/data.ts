import { z } from 'zod';

export type DataError =
  | { kind: 'forbidden' }
  | { kind: 'blocked'; column: string }
  | { kind: 'conflict'; constraint: string | null }
  | { kind: 'notFound' }
  | { kind: 'network' }
  | { kind: 'invalid'; message: string }
  | { kind: 'unknown'; code: string };

export class DataFailure extends Error {
  constructor(readonly error: DataError) {
    super(`data failure: ${error.kind}`); // i18n-ignore
    this.name = 'DataFailure';
  }
}

// What supabase-js hands back as `error`. Network failures arrive with code ''.
export type PgErrorLike = { code: string; message: string; details: string | null };

const CONTENT_FILTER_SQLSTATE = 'PV001';

const ContentFilterDetail = z
  .string()
  .transform((text, ctx) => {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      ctx.addIssue({ code: 'custom', message: 'detail is not JSON' }); // i18n-ignore
      return z.NEVER;
    }
  })
  .pipe(z.object({ column: z.string() }));

export function toDataError(e: PgErrorLike): DataError {
  switch (e.code) {
    case '':
      return { kind: 'network' };
    case '42501':
      return { kind: 'forbidden' };
    case 'PGRST116':
      return { kind: 'notFound' };
    case '23505':
      return { kind: 'conflict', constraint: /constraint "([^"]+)"/.exec(e.message)?.[1] ?? null };
    case CONTENT_FILTER_SQLSTATE: {
      const detail = ContentFilterDetail.safeParse(e.details);
      if (detail.success) return { kind: 'blocked', column: detail.data.column };
      return { kind: 'unknown', code: e.code };
    }
    default:
      return { kind: 'unknown', code: e.code };
  }
}

export function decode<T>(
  schema: z.ZodType<T>,
  res: { data: unknown; error: PgErrorLike | null },
): T {
  if (res.error) throw new DataFailure(toDataError(res.error));
  const parsed = schema.safeParse(res.data);
  if (!parsed.success) throw new DataFailure({ kind: 'invalid', message: z.prettifyError(parsed.error) });
  return parsed.data;
}

const MAX_RETRIES = 3;

export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false;
  if (!(error instanceof DataFailure)) return false;
  return error.error.kind === 'network' || error.error.kind === 'unknown';
}

// React Native AppState status: only `active` is in front of the user. iOS passes through `inactive`
// for the app switcher or an incoming call, and Android reports `background`.
export function isForeground(status: string): boolean {
  return status === 'active';
}
