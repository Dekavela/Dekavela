// src/lib/admin-review.ts
// The review queue. The database re-checks every action against the signed-in person's permissions.
import { supabase } from './supabase/client';

export type Kind = 'post' | 'event' | 'product';

export interface QueueItem {
  kind: Kind;
  id: string;
  title: string;
  author: string | null;
  submitted_at: string;
  auto_publish_at: string | null;
}

function db() {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

const TABLE: Record<Kind, string> = { post: 'posts', event: 'events', product: 'products' };
const EDITOR: Record<Kind, string> = {
  post: 'admin/posts/edit/',
  event: 'admin/events/edit/',
  product: 'admin/products/edit/',
};

export const editPath = (k: Kind) => EDITOR[k];
export const publishPerm = (k: Kind) => `${TABLE[k]}.publish`;
export const kindLabel = (k: Kind) => (k === 'post' ? 'Post' : k === 'event' ? 'Event' : 'Product');

export async function fetchQueue(): Promise<QueueItem[]> {
  const { data, error } = await db().rpc('review_queue');
  if (error) throw error;
  return (data ?? []) as QueueItem[];
}

export async function approveItem(kind: Kind, id: string): Promise<void> {
  const { data, error } = await db().from(TABLE[kind]).update({ status: 'published' }).eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not_saved');
}

export async function sendBackItem(kind: Kind, id: string, note: string | null): Promise<void> {
  const { data, error } = await db()
    .from(TABLE[kind])
    .update({ status: 'draft', review_note: note })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not_saved');
}