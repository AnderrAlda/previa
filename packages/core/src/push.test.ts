import { describe, expect, it } from 'vitest';
import { deadTokens, parseExpoSendResponse, PushRequest } from './push';

const uuid = 'a0000000-0000-4000-8000-000000000001';

describe('PushRequest', () => {
  const valid = { user_ids: [uuid], title: 'hola', body: 'quedamos?' };

  it('accepts a minimal request and optional data', () => {
    expect(PushRequest.safeParse(valid).success).toBe(true);
    expect(PushRequest.safeParse({ ...valid, data: { url: '/x' } }).success).toBe(true);
  });

  it('accepts the seed user id, which has no RFC version digit', () => {
    const seedUser = 'f0000000-0000-0000-0000-00000000000f';
    expect(PushRequest.safeParse({ ...valid, user_ids: [seedUser] }).success).toBe(true);
  });

  it('rejects empty or oversized fields', () => {
    expect(PushRequest.safeParse({ ...valid, user_ids: [] }).success).toBe(false);
    expect(PushRequest.safeParse({ ...valid, user_ids: Array(1001).fill(uuid) }).success).toBe(false);
    expect(PushRequest.safeParse({ ...valid, user_ids: ['nope'] }).success).toBe(false);
    expect(PushRequest.safeParse({ ...valid, title: '' }).success).toBe(false);
    expect(PushRequest.safeParse({ ...valid, title: 'x'.repeat(101) }).success).toBe(false);
    expect(PushRequest.safeParse({ ...valid, body: 'x'.repeat(241) }).success).toBe(false);
  });
});

describe('parseExpoSendResponse', () => {
  it('parses the real DeviceNotRegistered response', () => {
    const json = JSON.parse(
      '{"data":[{"status":"error","message":"\\"ExponentPushToken[zz]\\" is not a registered push notification recipient...","details":{"error":"DeviceNotRegistered","expoPushToken":"ExponentPushToken[zz]"}}]}',
    );
    const tickets = parseExpoSendResponse(json, 1);
    expect(deadTokens(['ExponentPushToken[zz]'], tickets)).toEqual(['ExponentPushToken[zz]']);
  });

  it('parses a mixed batch in order', () => {
    const tickets = parseExpoSendResponse(
      { data: [{ status: 'ok', id: 'abc' }, { status: 'error', message: 'boom' }] },
      2,
    );
    expect(tickets.map((t) => t.status)).toEqual(['ok', 'error']);
  });

  it('throws on the request-level errors form', () => {
    expect(() =>
      parseExpoSendResponse({ errors: [{ code: 'VALIDATION_ERROR', message: 'bad body' }] }, 1),
    ).toThrow(/bad body/);
  });

  it('throws on a length mismatch', () => {
    expect(() => parseExpoSendResponse({ data: [{ status: 'ok', id: 'a' }] }, 2)).toThrow(/1 tickets for 2/);
  });

  it('throws on a malformed body', () => {
    expect(() => parseExpoSendResponse({ data: [{ status: 'weird' }] }, 1)).toThrow();
    expect(() => parseExpoSendResponse('nope', 1)).toThrow();
  });
});

describe('deadTokens', () => {
  const tokens = ['ExponentPushToken[a]', 'ExponentPushToken[b]', 'ExponentPushToken[c]', 'ExponentPushToken[d]'];

  it('drops only tokens whose ticket says DeviceNotRegistered', () => {
    const tickets = parseExpoSendResponse(
      {
        data: [
          { status: 'ok', id: '1' },
          { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
          { status: 'error', message: 'slow down', details: { error: 'MessageRateExceeded' } },
          { status: 'error', message: 'no details' },
        ],
      },
      4,
    );
    expect(deadTokens(tokens, tickets)).toEqual(['ExponentPushToken[b]']);
  });

  it('keeps tokens on credentials and size errors', () => {
    const tickets = parseExpoSendResponse(
      {
        data: [
          { status: 'error', message: 'x', details: { error: 'InvalidCredentials' } },
          { status: 'error', message: 'x', details: { error: 'MessageTooBig' } },
        ],
      },
      2,
    );
    expect(deadTokens(tokens.slice(0, 2), tickets)).toEqual([]);
  });
});
