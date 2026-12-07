import { z } from 'zod';
import { CheckinId, NightId, UserId, VenueId } from './ids';

export const CHECKIN_PHOTOS_BUCKET = 'checkin-photos';

export type CheckinPhotoPaths = { front: string; back: string };

// The bucket policy and the checkins row both require the owner's folder.
// Keyed by the check-in id, so a retried upload overwrites the same objects.
export function checkinPhotoPaths(owner: UserId, checkin: CheckinId): CheckinPhotoPaths {
  return { front: `${owner}/${checkin}-front.jpg`, back: `${owner}/${checkin}-back.jpg` };
}

export const Checkin = z.object({
  id: CheckinId,
  night_id: NightId,
  venue_id: VenueId,
  position: z.number().int().positive(),
});
export type Checkin = z.infer<typeof Checkin>;
