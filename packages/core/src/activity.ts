import { z } from 'zod';
import { ACTIVITY_KINDS, REACTIONS } from './enums';
import { NightId } from './ids';
import { Companion } from './nights';
import { REACTION_LABEL } from './night-social';
import { t } from './i18n';

// What other people did with you, newest first. The push copy for the same kinds lives in
// activity_push_message (supabase/migrations/20261214000100_activity.sql).
export const ACTIVITY_SELECT =
  'id, kind, created_at, read_at, night_id, reaction, actor:profiles!activity_actor_id_fkey(id, username, display_name), comment:night_comments(body), city:cities(name)';
export const ACTIVITY_PAGE = 50;

const Row = z.object({
  id: z.guid(),
  kind: z.enum(ACTIVITY_KINDS),
  created_at: z.string(),
  read_at: z.string().nullable(),
  night_id: NightId.nullable(),
  reaction: z.enum(REACTIONS).nullable(),
  actor: Companion.nullable(),
  comment: z.object({ body: z.string() }).nullable(),
  city: z.object({ name: z.string() }).nullable(),
});
type Row = z.infer<typeof Row>;

function describe(r: Row): { text: string; href: string } | null {
  const night = r.night_id ? `/night/${r.night_id}` : null;
  switch (r.kind) {
    case 'follow':
      return r.actor && { text: t.activity.follow, href: `/u/${r.actor.username}` };
    case 'reaction': {
      const label = r.reaction && REACTION_LABEL[r.reaction];
      return night && label ? { text: t.activity.reaction(label.emoji, label.label), href: night } : null;
    }
    case 'comment':
      return night ? { text: t.activity.comment(r.comment?.body ?? null), href: night } : null;
    case 'route_save':
      return night ? { text: t.activity.routeSave, href: night } : null;
    case 'badge':
      return r.city && { text: t.activity.local(r.city.name), href: '/tu' };
  }
}

export const Activity = z.array(
  Row.transform((r, ctx) => {
    const said = describe(r);
    if (!said || (r.kind !== 'badge') !== (r.actor !== null)) {
      ctx.addIssue({ code: 'custom', message: `activity ${r.id} does not fit its kind ${r.kind}` }); // i18n-ignore
      return z.NEVER;
    }
    const title = r.actor ? `@${r.actor.username}` : t.activity.newBadge;
    return { id: r.id, kind: r.kind, at: r.created_at, unread: r.read_at === null, actor: r.actor, title, ...said };
  }),
);
export type ActivityItem = z.infer<typeof Activity>[number];
