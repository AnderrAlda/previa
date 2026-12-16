import { DataFailure } from './data';
import type { UserId } from './ids';

type StorageResult<T> = { data: T | null; error: { message: string } | null };

// The slice of a supabase-js storage bucket that account deletion needs.
export type PhotoBucket = {
  list(folder: string, options: { limit: number }): Promise<StorageResult<{ name: string }[]>>;
  remove(paths: string[]): Promise<StorageResult<{ name: string }[]>>;
};

export const PHOTO_PAGE = 100;

function storageFailure(message: string): DataFailure {
  return new DataFailure({ kind: 'unknown', code: `storage: ${message}` });
}

// Photos can only go through the Storage API (storage.protect_delete blocks SQL deletes),
// and delete_account refuses while any remain, so the app empties the folder first.
// Listing again after each removal reaches every page without an offset.
export async function removeAllPhotos(bucket: PhotoBucket, owner: UserId): Promise<void> {
  for (;;) {
    const listed = await bucket.list(owner, { limit: PHOTO_PAGE });
    if (listed.error) throw storageFailure(listed.error.message);
    if (!listed.data || listed.data.length === 0) return;
    const removed = await bucket.remove(listed.data.map((object) => `${owner}/${object.name}`));
    if (removed.error) throw storageFailure(removed.error.message);
    // The bucket policy filters silently: nothing removed would mean listing the same page forever.
    if (!removed.data || removed.data.length === 0) throw storageFailure('nothing removed'); // i18n-ignore
  }
}
