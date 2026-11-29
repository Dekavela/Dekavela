// src/lib/admin-categories.ts
import { supabase } from './supabase/client';
import { contentError } from './admin-posts';

export interface CategoryRow {
  slug: string;
  name: string;
  description: string;
  sort_order: number;
}

function db() {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

export async function listCategories(): Promise<CategoryRow[]> {
  const { data, error } = await db()
    .from('categories')
    .select('slug, name, description, sort_order')
    .order('sort_order')
    .order('slug');
  if (error) throw error;
  return (data ?? []) as CategoryRow[];
}

export async function createCategory(row: CategoryRow): Promise<void> {
  const { error } = await db().from('categories').insert(row);
  if (error) throw error;
}

export async function updateCategory(
  slug: string,
  fields: Pick<CategoryRow, 'name' | 'description' | 'sort_order'>
): Promise<void> {
  const { data, error } = await db().from('categories').update(fields).eq('slug', slug).select('slug');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not_saved');
}

export async function deleteCategory(slug: string): Promise<void> {
  const { data, error } = await db().from('categories').delete().eq('slug', slug).select('slug');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not_saved');
}

export function categoryError(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  if (e?.code === '23503')
    return 'This category still has posts. Move or delete those posts first, then try again.';
  if (e?.code === '23505') return 'A category with that web address already exists.';
  if (e?.code === '23514') {
    if ((e.message ?? '').includes('slug_format'))
      return 'The web address may only use lowercase letters, numbers and single hyphens.';
    return 'The name must be 1–60 characters and the description up to 300.';
  }
  return contentError(err);
}