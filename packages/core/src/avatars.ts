import type { UserId } from './ids';

export const AVATARS_BUCKET = 'avatars';

// The bucket policy and profiles.avatar_path both require <owner>/<uuid>.jpg.
// A fresh name per photo, so an image cached under the old URL never shows as the new one.
export function avatarPath(owner: UserId, fresh: string): string {
  return `${owner}/${fresh}.jpg`;
}

// Turns a loader of many keys into a getter of one: every key asked for before the
// next macrotask goes out in a single call. Avatars render one by one, but a screen
// full of them should cost one request.
export function batched<K, V, F>(
  load: (keys: K[]) => Promise<ReadonlyMap<K, V>>,
  fallback: F,
): (key: K) => Promise<V | F> {
  let pending: { keys: Set<K>; result: Promise<ReadonlyMap<K, V>> } | null = null;
  return (key) => {
    if (!pending) {
      const keys = new Set<K>();
      const result = new Promise<ReadonlyMap<K, V>>((resolve, reject) =>
        setTimeout(() => {
          pending = null;
          load([...keys]).then(resolve, reject);
        }, 0),
      );
      pending = { keys, result };
    }
    pending.keys.add(key);
    return pending.result.then((found) => (found.has(key) ? (found.get(key) as V) : fallback));
  };
}
