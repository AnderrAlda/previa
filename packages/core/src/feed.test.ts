import { describe, expect, it } from 'vitest';
import { FEED_PAGE_SIZE, FeedItem, feedCursor } from './feed';

const row = (n: number, at = '2026-12-05T00:40:00.123456+00:00') => ({
  id: `d0000000-0000-0000-0000-00000000000${n}`,
  position: 2,
  created_at: at,
  photo_front: `u/${n}-front.jpg`,
  photo_back: `u/${n}-back.jpg`,
  venue: { id: 'b0000000-0000-0000-0000-000000000001', name: 'Sótano Nueve' },
  night: {
    id: 'a0000000-0000-0000-0000-000000000001',
    night_of: '2026-12-04',
    city: { time_zone: 'Europe/Madrid' },
    user: { id: 'f0000000-0000-0000-0000-0000000000b0', username: 'noctambula', display_name: 'Noctámbula' },
  },
});

describe('FeedItem', () => {
  it('reads a check-in with its author, venue and night', () => {
    expect(FeedItem.parse(row(1))).toEqual({
      id: 'd0000000-0000-0000-0000-000000000001',
      position: 2,
      at: '2026-12-05T00:40:00.123456+00:00',
      venue: { id: 'b0000000-0000-0000-0000-000000000001', name: 'Sótano Nueve' },
      photos: { front: 'u/1-front.jpg', back: 'u/1-back.jpg' },
      night: { id: 'a0000000-0000-0000-0000-000000000001', nightOf: '2026-12-04', timeZone: 'Europe/Madrid' },
      author: { id: 'f0000000-0000-0000-0000-0000000000b0', username: 'noctambula', displayName: 'Noctámbula' },
    });
  });

  it('rejects a row without its venue or night', () => {
    expect(FeedItem.safeParse({ ...row(1), venue: null }).success).toBe(false);
    expect(FeedItem.safeParse({ ...row(1), night: null }).success).toBe(false);
  });
});

describe('feedCursor', () => {
  it('has no next page when the page came back short', () => {
    expect(feedCursor([FeedItem.parse(row(1))])).toBeNull();
    expect(feedCursor([])).toBeNull();
  });

  it('points after the last item of a full page, keeping the exact timestamp', () => {
    const page = Array.from({ length: FEED_PAGE_SIZE }, (_, i) => FeedItem.parse(row(i % 10)));
    const last = page[page.length - 1]!;
    expect(feedCursor(page)).toEqual({ p_before_at: last.at, p_before_id: last.id });
  });
});
