import { z } from 'zod';
import { toDataError, type PgErrorLike } from './data';
import { VISIBILITIES } from './enums';
import { ListId, UserId, type VenueId } from './ids';
import { Venue, VENUE_SELECT } from './venues';

// `position` lives only in Postgres. The app keeps the order as array order.
export const LIST_SELECT = `id, user_id, title, description, visibility, items:list_items(position, note, venue:venues(${VENUE_SELECT}))`;

const ListItemRow = z.object({ position: z.number().int(), note: z.string(), venue: Venue });

const ListRow = z.object({
  id: ListId,
  user_id: UserId,
  title: z.string(),
  description: z.string(),
  visibility: z.enum(VISIBILITIES),
  items: z.array(ListItemRow),
});
const toList = ({ user_id, items, ...row }: z.infer<typeof ListRow>) => ({
  ...row,
  ownerId: user_id,
  items: [...items].sort((a, b) => a.position - b.position).map(({ venue, note }) => ({ venue, note })),
});

export const List = ListRow.transform(toList);
export type List = z.infer<typeof List>;

// Someone else's list, as the lists tab proposes it (`discover_lists`): it also names its author.
export const OTHERS_LIST_SELECT = `${LIST_SELECT}, owner:profiles(username)`;
export const OthersList = ListRow.extend({ owner: z.object({ username: z.string() }) }).transform(
  ({ owner, ...row }) => ({ ...toList(row), owner: owner.username }),
);
export type OthersList = z.infer<typeof OthersList>;
export type ListItem = List['items'][number];

export const ListDraft = z.object({
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500),
  visibility: z.enum(VISIBILITIES),
});
export type ListDraft = z.infer<typeof ListDraft>;

export const ItemNote = z.string().trim().max(280);

export type ListField = 'title' | 'description' | 'note';

export type ListProblem =
  | { kind: 'invalid'; field: ListField }
  | { kind: 'blocked'; field: ListField }
  | { kind: 'duplicate' }
  | { kind: 'unknown' };

export type Parsed<T> = { ok: true; value: T } | { ok: false; problem: ListProblem };

export function parseListDraft(input: { title: string; description: string; visibility: string }): Parsed<ListDraft> {
  const result = ListDraft.safeParse(input);
  if (result.success) return { ok: true, value: result.data };
  const field = result.error.issues[0]?.path[0] === 'description' ? 'description' : 'title';
  return { ok: false, problem: { kind: 'invalid', field } };
}

export function parseItemNote(note: string): Parsed<string> {
  const result = ItemNote.safeParse(note);
  return result.success ? { ok: true, value: result.data } : { ok: false, problem: { kind: 'invalid', field: 'note' } };
}

const isListField = (column: string): column is ListField =>
  column === 'title' || column === 'description' || column === 'note';

export function listWriteProblem(error: PgErrorLike): ListProblem {
  const e = toDataError(error);
  if (e.kind === 'blocked' && isListField(e.column)) return { kind: 'blocked', field: e.column };
  if (e.kind === 'conflict') return { kind: 'duplicate' };
  return { kind: 'unknown' };
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const target = Math.max(0, Math.min(items.length - 1, to));
  if (from < 0 || from >= items.length || from === target) return [...items];
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(target, 0, moved as T);
  return next;
}

export function positionRows(listId: ListId, venueIds: readonly VenueId[]) {
  return venueIds.map((venue_id, i) => ({ list_id: listId, venue_id, position: i + 1 }));
}
