// src/lib/admin-media.ts
// Lists every uploaded file and lets an admin delete the ones nothing uses.
import { supabase } from './supabase/client';

export interface MediaFile {
  name: string;               // path inside the bucket, e.g. posts/<id>/<time>-display.webp
  size: number;
  mime: string | null;
  created_at: string;
  used_in: string | null;     // null = nothing uses this file
}

const BUCKET = 'content';

function db() {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

interface Row {
  m_name: string;
  m_size: number | string;
  m_mime: string | null;
  m_created: string;
  m_used: string | null;
  m_total: number | string;
}

export async function listMedia(
  filter: 'all' | 'unused',
  offset: number,
  limit: number
): Promise<{ rows: MediaFile[]; total: number }> {
  const { data, error } = await db().rpc('media_list', {
    p_filter: filter,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) throw error;
  const rows = (data ?? []) as Row[];
  return {
    rows: rows.map((r) => ({
      name: r.m_name,
      size: Number(r.m_size),
      mime: r.m_mime,
      created_at: r.m_created,
      used_in: r.m_used,
    })),
    total: rows.length > 0 ? Number(rows[0].m_total) : 0,
  };
}

export const publicUrl = (name: string) => db().storage.from(BUCKET).getPublicUrl(name).data.publicUrl;

export async function deleteFiles(names: string[]): Promise<number> {
  const { data, error } = await db().storage.from(BUCKET).remove(names);
  if (error) throw error;
  return data?.length ?? 0;
}

export const sizeText = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export function mediaError(err: unknown): string {
  const msg = (err as { message?: string } | null)?.message ?? '';
  if (msg.includes('not_allowed')) return 'You do not have permission to do that.';
  if (/row-level security|unauthorized|forbidden/i.test(msg)) return 'You do not have permission to do that.';
  return 'Something went wrong. Please try again.';
}