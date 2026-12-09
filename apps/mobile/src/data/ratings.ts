import { DataFailure, ratingRow, shouldRetry, toDataError, type CheckinId, type Rating } from '@previa/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

type SaveRating = { checkinId: CheckinId; rating: Rating };

// One rating per check-in: saving again replaces it, so a retry or an edit lands on the same row.
async function saveRating({ checkinId, rating }: SaveRating): Promise<void> {
  const { error } = await supabase.from('ratings').upsert(ratingRow(checkinId, rating), { onConflict: 'checkin_id' });
  if (error) throw new DataFailure(toDataError(error));
}

export function useSaveRating() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveRating,
    retry: shouldRetry,
    // The diary carries each note's genres for your profile numbers.
    onSuccess: () =>
      Promise.all(
        ['venues', 'venue', 'diary', 'night'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
  });
}
