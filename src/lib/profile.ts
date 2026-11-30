// src/lib/profile.ts
import { supabase } from './supabase/client';

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  role: string;
}

function client() {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

const avatarPath = (userId: string) => `${userId}/avatar`;

export async function getMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await client()
    .from('profiles')
    .select('id, display_name, avatar_url, role')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function updateDisplayName(userId: string, name: string): Promise<void> {
  const { data, error } = await client()
    .from('profiles')
    .update({ display_name: name })
    .eq('id', userId)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not_saved');
}

/** Crops to a centered square, shrinks to 256x256, encodes as WebP (JPEG where WebP is unavailable). */
async function toSquareBlob(file: File, size = 256): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('not_image');
  if (file.size > 10 * 1024 * 1024) throw new Error('too_large');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('unsupported');
  }

  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('unsupported');
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side,
    0, 0, size, size
  );
  bitmap.close();

  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

  let blob = await encode('image/webp', 0.85);
  if (!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg', 0.88); // e.g. older Safari
  if (!blob) throw new Error('unsupported');
  return blob;
}

/** Uploads an already-prepared square photo and returns its public address. */
export async function uploadAvatarBlob(userId: string, blob: Blob): Promise<string> {
  const path = avatarPath(userId);

  const { error: upErr } = await client()
    .storage.from('avatars')
    .upload(path, blob, { upsert: true, contentType: blob.type, cacheControl: '3600' });
  if (upErr) throw upErr;

  const { data } = client().storage.from('avatars').getPublicUrl(path);
  // ?v= makes browsers fetch the new picture instead of a cached old one.
  const publicUrl = `${data.publicUrl}?v=${Date.now()}`;

  const { error } = await client().from('profiles').update({ avatar_url: publicUrl }).eq('id', userId);
  if (error) throw error;
  return publicUrl;
}

/** Old one-step version (no editor). Kept in case you want it elsewhere. */
export async function uploadAvatar(userId: string, file: File): Promise<string> {
  return uploadAvatarBlob(userId, await toSquareBlob(file));
}

export async function removeAvatar(userId: string): Promise<void> {
  const { error: rmErr } = await client().storage.from('avatars').remove([avatarPath(userId)]);
  if (rmErr) throw rmErr;
  const { error } = await client().from('profiles').update({ avatar_url: null }).eq('id', userId);
  if (error) throw error;
}