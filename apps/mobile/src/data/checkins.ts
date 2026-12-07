import {
  Checkin,
  CHECKIN_PHOTOS_BUCKET,
  checkinPhotoPaths,
  DataFailure,
  decode,
  shouldRetry,
  type CheckinId,
  type UserId,
  type VenueId,
} from '@previa/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

// One per capture: the id is made when the photos are taken and every retry
// sends the same one, so the server never makes a second check-in for it.
export type CheckinDraft = {
  id: CheckinId;
  owner: UserId;
  venueId: VenueId;
  frontUri: string;
  backUri: string;
};

async function upload(path: string, uri: string) {
  const body = await (await fetch(uri)).arrayBuffer();
  // upsert: a retry after a lost response overwrites the same object.
  const { error } = await supabase.storage
    .from(CHECKIN_PHOTOS_BUCKET)
    .upload(path, body, { contentType: 'image/jpeg', upsert: true });
  if (error) throw new DataFailure({ kind: 'unknown', code: `storage: ${error.message}` });
}

async function submitCheckin(draft: CheckinDraft): Promise<Checkin> {
  const paths = checkinPhotoPaths(draft.owner, draft.id);
  await Promise.all([upload(paths.front, draft.frontUri), upload(paths.back, draft.backUri)]);
  return decode(
    Checkin,
    await supabase.rpc('check_in', {
      p_id: draft.id,
      p_venue: draft.venueId,
      p_photo_front: paths.front,
      p_photo_back: paths.back,
    }),
  );
}

export function useSubmitCheckin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: submitCheckin,
    retry: shouldRetry,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['venue'] }),
  });
}
