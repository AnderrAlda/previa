import { AVATARS_BUCKET, avatarPath, batched, DataFailure, toDataError, UserId } from '@previa/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';

const SIGNED_URL_SECONDS = 3600;
const AVATAR_PX = 512;
// Ids per profiles read: keeps the GET URL short however many avatars a screen has.
const IDS_PER_READ = 100;

function storageFailure(message: string) {
  return new DataFailure({ kind: 'unknown', code: `storage: ${message}` });
}

// Every avatar on screen asks for itself; they meet here and cost one profiles read
// and one signing call. People without a photo are simply absent from the map.
const avatarUrl = batched(async (ids: UserId[]) => {
  const reads = [];
  for (let i = 0; i < ids.length; i += IDS_PER_READ) {
    reads.push(supabase.from('profiles').select('id, avatar_path').in('id', ids.slice(i, i + IDS_PER_READ)));
  }
  const rows = (await Promise.all(reads)).flatMap(({ data, error }) => {
    if (error) throw new DataFailure(toDataError(error));
    return data;
  });
  const pathOf = new Map(rows.flatMap((row) => (row.avatar_path ? [[row.avatar_path, row.id] as const] : [])));
  if (pathOf.size === 0) return new Map<UserId, string>();
  const signed = await supabase.storage.from(AVATARS_BUCKET).createSignedUrls([...pathOf.keys()], SIGNED_URL_SECONDS);
  if (signed.error) throw storageFailure(signed.error.message);
  return new Map(
    signed.data.flatMap((s) => {
      const id = s.path ? pathOf.get(s.path) : undefined;
      return id && s.signedUrl ? [[UserId.parse(id), s.signedUrl] as const] : [];
    }),
  );
}, null);

export const avatarKey = (id: UserId) => ['avatar', id] as const;

// null: no photo (or not a real user, as in the catalog): the initials stay.
export function useAvatarUrl(id: string) {
  const user = UserId.safeParse(id);
  return useQuery({
    queryKey: ['avatar', id],
    queryFn: () => avatarUrl(user.data!),
    enabled: user.success,
    // Signed for an hour; refetched on the next mount once it is close to running out.
    staleTime: (SIGNED_URL_SECONDS - 600) * 1000,
  });
}

// Square crop in the picker, then shrunk to what an avatar ever shows. null: cancelled.
export async function pickAvatar(): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;
  const side = Math.min(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  // The web picker does not crop: take the centre square there.
  if (asset.width !== asset.height) {
    context.crop({ originX: (asset.width - side) / 2, originY: (asset.height - side) / 2, width: side, height: side });
  }
  if (side > AVATAR_PX) context.resize({ width: AVATAR_PX, height: AVATAR_PX });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return saved.uri;
}

async function currentPath(me: UserId): Promise<string | null> {
  const { data, error } = await supabase.from('profiles').select('avatar_path').eq('id', me).single();
  if (error) throw new DataFailure(toDataError(error));
  return data.avatar_path;
}

async function setPath(me: UserId, path: string | null) {
  const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', me);
  if (error) throw new DataFailure(toDataError(error));
}

// Best-effort: a leftover is private to its owner (only the current photo is readable by
// others) and goes when the account is deleted.
async function forget(path: string | null) {
  if (path) await supabase.storage.from(AVATARS_BUCKET).remove([path]);
}

// Needs the profile row: the bucket refuses uploads before it exists.
export async function saveAvatar(me: UserId, uri: string) {
  const old = await currentPath(me);
  const path = avatarPath(me, Crypto.randomUUID());
  const body = await (await fetch(uri)).arrayBuffer();
  const { error } = await supabase.storage.from(AVATARS_BUCKET).upload(path, body, { contentType: 'image/jpeg' });
  if (error) throw storageFailure(error.message);
  try {
    await setPath(me, path);
  } catch (failure) {
    await forget(path);
    throw failure;
  }
  await forget(old);
}

export async function removeAvatar(me: UserId) {
  const old = await currentPath(me);
  await setPath(me, null);
  await forget(old);
}

// Change or remove your own photo; every avatar of yours on screen follows.
export function useAvatarEdit(me: UserId | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (uri: string | null) => {
      if (me === null) throw new Error('editing the avatar needs a signed-in user');
      await (uri === null ? removeAvatar(me) : saveAvatar(me, uri));
    },
    onSettled: () => (me ? queryClient.invalidateQueries({ queryKey: avatarKey(me) }) : undefined),
  });
}
