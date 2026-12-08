import { CHECKIN_PHOTOS_BUCKET, DataFailure } from '@previa/core';
import { supabase } from '../lib/supabase';

const SIGNED_URL_SECONDS = 3600;

type Shot = { photos: { front: string; back: string } };

// Signs both photos of every shot in one call; a shot whose photos the viewer may not read is dropped.
export async function withPhotoUrls<T extends Shot>(
  shots: readonly T[],
): Promise<(T & { urls: { front: string; back: string } })[]> {
  if (shots.length === 0) return [];
  const signed = await supabase.storage.from(CHECKIN_PHOTOS_BUCKET).createSignedUrls(
    shots.flatMap(({ photos }) => [photos.front, photos.back]),
    SIGNED_URL_SECONDS,
  );
  if (signed.error) throw new DataFailure({ kind: 'unknown', code: `storage: ${signed.error.message}` });
  const urlOf = new Map(signed.data?.flatMap((s) => (s.signedUrl ? [[s.path, s.signedUrl] as const] : [])));
  return shots.flatMap((shot) => {
    const front = urlOf.get(shot.photos.front);
    const back = urlOf.get(shot.photos.back);
    return front && back ? [{ ...shot, urls: { front, back } }] : [];
  });
}
