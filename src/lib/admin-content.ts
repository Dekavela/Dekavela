// src/lib/admin-content.ts
// One list across posts, events and products, plus bulk actions.
// The database re-checks every change against the signed-in person's permissions.
import { supabase } from './supabase/client';
import type { Kind } from './admin-review';
import type { Status } from './review';

export interface ContentRow {
  kind: Kind;
  id: string;
  slug: string;
  title: string;
  status: Status;
  updated_at: string;
  created_by: string | null;
  scheduled_at: string | null;
}

export type BulkAction = 'submit' | 'publish' | 'draft' | 'delete';

const TABLE: Record<Kind, string> = { post: 'posts', event: 'events', product: 'products' };

/** The permission a person needs for this kind of item, for example "posts.publish". */
export const permName = (kind: Kind, what: 'publish' | 'delete') => `${TABLE[kind]}.${what}`;

function db() {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

export async function listContent(opts: {
  kind: '' | Kind;
  status: '' | Status;
  mine: boolean;
  search: string;
  offset: number;
  limit: number;
}): Promise<{ rows: ContentRow[]; total: number }> {
  const { data, error } = await db().rpc('content_list', {
    p_kind: opts.kind || null,
    p_status: opts.status || null,
    p_mine: opts.mine,
    p_search: opts.search || null,
    p_limit: opts.limit,
    p_offset: opts.offset,
  });
  if (error) throw error;
  const rows = (data ?? []) as (ContentRow & { total: number | string })[];
  return {
    rows: rows.map(({ total: _t, ...r }) => r),
    total: rows.length > 0 ? Number(rows[0].total) : 0,
  };
}

/**
 * Applies one action to many items. Items already in the target state are skipped.
 * Deleting leaves the image files in storage; the media library finds them as "unused".
 */
export async function bulkApply(
  action: BulkAction,
  items: ContentRow[]
): Promise<{ done: number; skipped: number }> {
  const applicable = items.filter((i) => {
    if (action === 'delete') return true;
    if (action === 'submit') return i.status === 'draft';
    if (action === 'publish') return i.status !== 'published';
    return i.status !== 'draft';
  });
  const next = action === 'submit' ? 'pending' : action === 'publish' ? 'published' : 'draft';

  let done = 0;
  for (const kind of ['post', 'event', 'product'] as Kind[]) {
    const ids = applicable.filter((i) => i.kind === kind).map((i) => i.id);
    if (ids.length === 0) continue;

    if (action === 'delete') {
      const { data, error } = await db().from(TABLE[kind]).delete().in('id', ids).select('id');
      if (error) throw error;
      done += data?.length ?? 0;
    } else {
      const { data, error } = await db().from(TABLE[kind]).update({ status: next }).in('id', ids).select('id');
      if (error) throw error;
      done += data?.length ?? 0;
    }
  }
  return { done, skipped: items.length - applicable.length };
}