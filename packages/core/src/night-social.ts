import { z } from 'zod';
import { REACTIONS, type Reaction } from './enums';
import { UserId } from './ids';
import { t } from './i18n';
import { Companion } from './nights';

export const NIGHT_COMMENT_MAX = 280;

// The app's own reactions: no heart and no count anywhere, only who and how.
// `label` reads the catalog when asked, so it follows the language.
const reaction = (r: Reaction, emoji: string) => ({
  emoji,
  get label(): string {
    return t.reactions[r];
  },
});
export const REACTION_LABEL: Record<Reaction, { emoji: string; label: string }> = {
  fuego: reaction('fuego', '🔥'),
  brindis: reaction('brindis', '🥂'),
  bailazo: reaction('bailazo', '🪩'),
  envidia: reaction('envidia', '👀'),
};

export const NIGHT_REACTIONS_SELECT = 'reaction, created_at, user:profiles(id, username, display_name)';
export const NIGHT_COMMENTS_SELECT = 'id, body, created_at, user:profiles(id, username, display_name)';

const byTime = (a: { at: string }, b: { at: string }) => a.at.localeCompare(b.at);

// Newest first: the latest people to react lead the line.
export const NightReactions = z
  .array(z.object({ reaction: z.enum(REACTIONS), created_at: z.string(), user: Companion }))
  .transform((rows) =>
    rows
      .map((r) => ({ reaction: r.reaction, at: r.created_at, person: r.user }))
      .sort(byTime)
      .reverse(),
  );
export type NightReaction = z.infer<typeof NightReactions>[number];

// Oldest first, like a conversation.
export const NightComments = z
  .array(z.object({ id: z.uuid(), body: z.string(), created_at: z.string(), user: Companion }))
  .transform((rows) =>
    rows.map((c) => ({ id: c.id, body: c.body, at: c.created_at, author: c.user })).sort(byTime),
  );
export type NightComment = z.infer<typeof NightComments>[number];

export function reactionsOf(reactions: readonly NightReaction[], me: UserId | null) {
  return {
    mine: reactions.find((r) => r.person.id === me)?.reaction ?? null,
    others: reactions.filter((r) => r.person.id !== me),
  };
}
