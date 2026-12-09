import { describe, expect, it } from 'vitest';
import { PHOTO_PAGE, type PhotoBucket, removeAllPhotos } from './account';
import { DataFailure } from './data';
import { UserId } from './ids';

const me = UserId.parse('a0000000-0000-0000-0000-000000000001');

// A bucket that, like the real one, only lets the caller touch their own folder.
function fakeBucket(names: string[], { removable = true } = {}) {
  const objects = new Set(names.map((name) => `${me}/${name}`));
  const removed: string[][] = [];
  const bucket: PhotoBucket = {
    async list(folder, { limit }) {
      const inFolder = [...objects].filter((path) => path.startsWith(`${folder}/`));
      return { data: inFolder.slice(0, limit).map((path) => ({ name: path.slice(folder.length + 1) })), error: null };
    },
    async remove(paths) {
      removed.push(paths);
      const gone = removable ? paths.filter((path) => objects.delete(path)) : [];
      return { data: gone.map((name) => ({ name })), error: null };
    },
  };
  return { bucket, objects, removed };
}

describe('removeAllPhotos', () => {
  it('removes every photo in the owner folder, page after page', async () => {
    const names = Array.from({ length: PHOTO_PAGE * 2 + 3 }, (_, i) => `${i}-front.jpg`);
    const { bucket, objects, removed } = fakeBucket(names);
    await removeAllPhotos(bucket, me);
    expect(objects.size).toBe(0);
    expect(removed).toHaveLength(3);
    expect(removed.flat().every((path) => path.startsWith(`${me}/`))).toBe(true);
  });

  it('does nothing for a user without photos', async () => {
    const { bucket, removed } = fakeBucket([]);
    await removeAllPhotos(bucket, me);
    expect(removed).toHaveLength(0);
  });

  it('fails instead of looping when the bucket removes nothing', async () => {
    const { bucket } = fakeBucket(['1-front.jpg'], { removable: false });
    await expect(removeAllPhotos(bucket, me)).rejects.toBeInstanceOf(DataFailure);
  });

  it('fails when listing fails', async () => {
    const { bucket } = fakeBucket(['1-front.jpg']);
    bucket.list = async () => ({ data: null, error: { message: 'down' } });
    await expect(removeAllPhotos(bucket, me)).rejects.toBeInstanceOf(DataFailure);
  });
});
