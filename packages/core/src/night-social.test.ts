import { describe, expect, it } from 'vitest';
import { NightComments, NightReactions, REACTION_LABEL, reactionsOf } from './night-social';

const alice = 'a0000000-0000-4000-8000-000000000001';
const bob = 'b0000000-0000-4000-8000-000000000002';
const night = 'c0000000-0000-4000-8000-000000000003';
const person = (id: string, username: string) => ({ id, username, display_name: username });

describe('night reactions', () => {
  const rows = [
    { reaction: 'fuego', created_at: '2026-12-13T01:00:00Z', user: person(alice, 'alice') },
    { reaction: 'envidia', created_at: '2026-12-13T02:00:00Z', user: person(bob, 'bob') },
  ];

  it('decodes who reacted and how, newest first', () => {
    const reactions = NightReactions.parse(rows);
    expect(reactions.map((r) => [r.person.username, r.reaction])).toEqual([
      ['bob', 'envidia'],
      ['alice', 'fuego'],
    ]);
  });

  it('splits your own reaction from everyone else’s, never counting', () => {
    const { mine, others } = reactionsOf(NightReactions.parse(rows), alice as never);
    expect(mine).toBe('fuego');
    expect(others.map((r) => r.person.username)).toEqual(['bob']);
    expect(reactionsOf(NightReactions.parse(rows), null).mine).toBeNull();
  });

  it('labels every reaction with the app’s own words, no hearts', () => {
    expect(Object.values(REACTION_LABEL).join(' ')).not.toMatch(/❤|♥|like/);
    expect(Object.keys(REACTION_LABEL)).toEqual(['fuego', 'brindis', 'bailazo', 'envidia']);
  });

  it('rejects a reaction the app does not know', () => {
    expect(() => NightReactions.parse([{ ...rows[0], reaction: 'corazon' }])).toThrow();
  });
});

describe('night comments', () => {
  it('decodes comments oldest first with their author', () => {
    const comments = NightComments.parse([
      { id: night, body: 'segunda', created_at: '2026-12-13T02:00:00Z', user: person(bob, 'bob') },
      { id: alice, body: 'primera', created_at: '2026-12-13T01:00:00Z', user: person(alice, 'alice') },
    ]);
    expect(comments.map((c) => [c.author.username, c.body])).toEqual([
      ['alice', 'primera'],
      ['bob', 'segunda'],
    ]);
  });
});
