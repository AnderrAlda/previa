import { describe, expect, it } from 'vitest';
import { Activity } from './activity';
import { notificationRoute } from './night-prompt';

const alice = { id: 'a0000000-0000-4000-8000-000000000001', username: 'alice', display_name: 'Alice' };
const night = 'c0000000-0000-4000-8000-000000000003';
const row = (over: Record<string, unknown>) => ({
  id: 'e0000000-0000-4000-8000-000000000001',
  kind: 'follow',
  created_at: '2026-12-13T01:00:00Z',
  read_at: null,
  night_id: null,
  reaction: null,
  actor: alice,
  comment: null,
  city: null,
  ...over,
});

describe('Activity', () => {
  it('says what happened, who did it and where it leads', () => {
    const items = Activity.parse([
      row({ kind: 'follow' }),
      row({ kind: 'reaction', night_id: night, reaction: 'fuego' }),
      row({ kind: 'comment', night_id: night, comment: { body: 'qué ruta' } }),
      row({ kind: 'route_save', night_id: night }),
      row({ kind: 'badge', actor: null, city: { name: 'Bilbao' }, read_at: '2026-12-13T02:00:00Z' }),
    ]);
    expect(items.map((i) => [i.actor?.username ?? null, i.text, i.href, i.unread])).toEqual([
      ['alice', 'te sigue.', '/u/alice', true],
      ['alice', 'reaccionó 🔥 fuego a tu noche.', `/night/${night}`, true],
      ['alice', 'comentó tu noche: «qué ruta»', `/night/${night}`, true],
      ['alice', 'se ha copiado tu ruta.', `/night/${night}`, true],
      [null, 'insignia nueva: ya eres local de Bilbao.', '/tu', false],
    ]);
  });

  it('keeps a comment it cannot read as a plain line', () => {
    const [item] = Activity.parse([row({ kind: 'comment', night_id: night })]);
    expect(item.text).toBe('comentó tu noche.');
  });

  it('rejects rows that do not fit their kind', () => {
    expect(Activity.safeParse([row({ kind: 'reaction', night_id: night })]).success).toBe(false);
    expect(Activity.safeParse([row({ kind: 'badge', actor: null })]).success).toBe(false);
    expect(Activity.safeParse([row({ kind: 'party' })]).success).toBe(false);
  });

  it('activity pushes open the activity screen', () => {
    expect(notificationRoute({ url: '/activity' })).toBe('/activity');
  });
});
