import { describe, expect, it } from 'vitest';
import { NIGHT_PROMPT, NightPromptClaims, notificationRoute } from './night-prompt';
import { PushRequest } from './push';

const city = 'c0000000-0000-0000-0000-000000000001';
const user = 'f0000000-0000-0000-0000-00000000000f';

describe('NIGHT_PROMPT', () => {
  it('is a valid push request and its tap opens the check-in', () => {
    expect(PushRequest.safeParse({ ...NIGHT_PROMPT, user_ids: [user] }).success).toBe(true);
    expect(notificationRoute(NIGHT_PROMPT.data)).toBe('/check-in');
  });
});

describe('NightPromptClaims', () => {
  it('parses the rows of claim_night_prompts', () => {
    expect(NightPromptClaims.parse([{ city_id: city, user_ids: [user] }])).toEqual([
      { city_id: city, user_ids: [user] },
    ]);
    expect(NightPromptClaims.parse([])).toEqual([]);
  });

  it('rejects malformed rows', () => {
    expect(NightPromptClaims.safeParse(null).success).toBe(false);
    expect(NightPromptClaims.safeParse([{ city_id: city, user_ids: [] }]).success).toBe(false);
    expect(NightPromptClaims.safeParse([{ city_id: 'nope', user_ids: [user] }]).success).toBe(false);
    expect(NightPromptClaims.safeParse([{ city_id: city, user_ids: ['nope'] }]).success).toBe(false);
  });
});

describe('notificationRoute', () => {
  it('ignores data that is missing, malformed or points elsewhere', () => {
    expect(notificationRoute(undefined)).toBeNull();
    expect(notificationRoute({})).toBeNull();
    expect(notificationRoute({ url: 42 })).toBeNull();
    expect(notificationRoute({ url: '/settings' })).toBeNull();
    expect(notificationRoute({ url: 'https://evil.example/check-in' })).toBeNull();
  });

  it('keeps the route when the data carries extra keys', () => {
    expect(notificationRoute({ url: '/check-in', from: 'night-prompt' })).toBe('/check-in');
  });
});
