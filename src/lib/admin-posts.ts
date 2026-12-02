// src/lib/admin-posts.ts
// Everything the posts screens ask of Supabase. The database re-checks every one of these
// actions against the signed-in person's permissions, whatever this file does.
import { supabase } from './supabase/client';

export interface PostRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  author: string;
  published_at: string;
  category: string;
  tags: string[];
  event_id: string | null;
  image_url: string | null;
  thumb_url: string | null;
  width: number | null;
  height: number | null;
  alt: string | null;
  download_url: string | null;
  status: 'draft' | 'pending' | 'scheduled' | 'published';
  auto_publish_at: string | null;
  scheduled_at: string | null;
  review_note: string | null;
  updated_at: string;
}


export type PostSummary = Pick<PostRow, 'id' | 'slug' | 'title' | 'category' | 'status' | 'published_at' | 'updated_at'>;

export type PostInput = Omit<
  PostRow,
  'id' | 'slug' | 'updated_at' | 'auto_publish_at' | 'review_note' | 'scheduled_at'
> & {
  review_note?: string | null;   // only set when an admin sends an item back
  scheduled_at?: string | null;  // only set when an admin schedules an item
};

function db() {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

const BUCKET = 'content';
const URL_MARKER = `/storage/v1/object/public/${BUCKET}/`;

// ---------- Reading ----------
export async function fetchCategories(): Promise<{ slug: string; name: string }[]> {
  const { data, error } = await db().from('categories').select('slug, name').order('sort_order').order('slug');
  if (error) throw error;
  return data ?? [];
}

export async function fetchEventOptions(): Promise<{ id: string; title: string; status: string }[]> {
  const { data, error } = await db()
    .from('events')
    .select('id, title, status')
    .order('starts_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return data ?? [];
}

export async function listPosts(opts: {
  status: '' | 'draft' | 'published';
  search: string;
  offset: number;
  limit: number;
}): Promise<{ rows: PostSummary[]; total: number }> {
  let q = db()
    .from('posts')
    .select('id, slug, title, category, status, published_at, updated_at', { count: 'exact' });
  if (opts.status) q = q.eq('status', opts.status);
  if (opts.search) q = q.ilike('title', `%${opts.search.replace(/[\\%_]/g, '\\$&')}%`);
  const { data, error, count } = await q
    .order('updated_at', { ascending: false })
    .range(opts.offset, opts.offset + opts.limit - 1);
  if (error) throw error;
  return { rows: (data ?? []) as PostSummary[], total: count ?? 0 };
}

export async function getPost(id: string): Promise<PostRow | null> {
  const { data, error } = await db().from('posts').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as PostRow | null;
}

// ---------- Writing ----------
export async function createPost(row: PostInput & { id: string; slug: string }): Promise<PostRow> {
  const { data, error } = await db().from('posts').insert(row).select('*').single();
  if (error) throw error;
  return data as PostRow;
}

export async function updatePost(id: string, row: PostInput): Promise<PostRow> {
  const { data, error } = await db().from('posts').update(row).eq('id', id).select('*');
  if (error) throw error;
  // Row Level Security hides rows you may not edit, so "0 rows" means "not allowed or gone".
  if (!data || data.length === 0) throw new Error('not_saved');
  return data[0] as PostRow;
}

export async function deletePost(id: string): Promise<void> {
  const { data, error } = await db().from('posts').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not_saved');
}

// ---------- Files ----------
export async function uploadPostFile(
  postId: string,
  label: 'display' | 'thumb' | 'full',
  blob: Blob,
  ext: string
): Promise<{ path: string; url: string }> {
  // A unique name per upload means files can be cached forever and replaced safely.
  const path = `posts/${postId}/${Date.now()}-${label}.${ext}`;
  const { error } = await db()
    .storage.from(BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw error;
  return { path, url: db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
}

export function pathFromUrl(fileUrl: string | null | undefined): string | null {
  if (!fileUrl) return null;
  const i = fileUrl.indexOf(URL_MARKER);
  if (i === -1) return null;
  try {
    return decodeURIComponent(fileUrl.slice(i + URL_MARKER.length).split('?')[0]);
  } catch {
    return null;
  }
}

/** Best effort: a failed cleanup must never break a save. */
export async function removeFiles(paths: (string | null | undefined)[]): Promise<void> {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  if (unique.length === 0) return;
  try {
    await db().storage.from(BUCKET).remove(unique);
  } catch {
    /* ignore */
  }
}

// ---------- Messages ----------
export function contentError(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  const msg = e?.message ?? '';

  if (msg.includes('not_allowed')) return 'You do not have permission to do that.';
  if (msg.includes('bad_publish_time')) return 'Choose a publish time in the future.';
  if (msg.includes('slug_locked')) return 'The web address cannot be changed after the first save.';
  if (msg.includes('not_saved')) return 'Not saved. You may not have permission, or the item no longer exists.';

  switch (e?.code) {
    case '23505':
      return 'That web address is already used by another post. Change the slug.';
    case '23514':
      if (msg.includes('storage_url')) return 'That image address is not allowed.';
      if (msg.includes('slug_format'))
        return 'That slug is not allowed. Use lowercase letters, numbers and hyphens, and not "page", "category" or "tag".';
      return 'One of the fields is too long or not valid.';
    case '23503':
      return 'The chosen category or event no longer exists. Reload the page.';
    case '42501':
      return 'You do not have permission to do that.';
  }

  if (/row-level security|unauthorized|forbidden/i.test(msg)) return 'You do not have permission to do that.';
  if (/too large|maximum allowed size|413/i.test(msg)) return 'A file is too large.';
  if (/mime|not supported|invalid/i.test(msg)) return 'That file type is not allowed.';
  return 'Something went wrong. Please try again.';
}