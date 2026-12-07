import { describe, expect, it } from 'vitest';
import { checkinPhotoPaths } from './checkins';
import { CheckinId, UserId } from './ids';

const owner = UserId.parse('a0000000-0000-0000-0000-000000000001');
const checkin = CheckinId.parse('d0000000-0000-0000-0000-000000000001');

describe('checkinPhotoPaths', () => {
  it('puts both photos in the owner folder, the only place the bucket lets them write', () => {
    const { front, back } = checkinPhotoPaths(owner, checkin);
    expect(front.startsWith(`${owner}/`)).toBe(true);
    expect(back.startsWith(`${owner}/`)).toBe(true);
    expect(front).not.toBe(back);
  });

  it('gives a retry of the same check-in the same paths', () => {
    expect(checkinPhotoPaths(owner, checkin)).toEqual(checkinPhotoPaths(owner, checkin));
  });
});
