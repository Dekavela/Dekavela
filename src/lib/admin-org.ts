// src/lib/admin-org.ts
// Everything the Organization screens ask of Supabase. The database re-checks each action
// against the signed-in person's permissions (org.manage), whatever this file does.
import { supabase } from './supabase/client';
import { contentError, pathFromUrl, removeFiles } from './admin-posts';
import { extensionFor } from './images';

export interface OrgSettings {
  full_name: string;
  school: string;
  department: string;
  founded: string;
  term: string;
  intro: string;
  vision: string;
  missions: string[];
}

export interface DivisionRow {
  slug: string;
  name: string;
  description: string;
  sort_order: number;
}

export interface MemberRow {
  id: string;
  name: string;
  role: string;
  division: string | null;
  photo_url: string | null;
  term: string;
  sort_order: number;
}

export interface HistoryRow {
  id: string;
  year: string;
  title: string;
  body: string;
  sort_order: number;
}

function db() {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

const nothingSaved = (data: unknown[] | null) => {
  // Row Level Security hides rows you may not change, so "0 rows" means "not allowed or gone".
  if (!data || data.length === 0) throw new Error('not_saved');
};

// ---------- Details ----------
export async function getSettings(): Promise<OrgSettings | null> {
  const { data, error } = await db()
    .from('org_settings')
    .select('full_name, school, department, founded, term, intro, vision, missions')
    .eq('id', true)
    .maybeSingle();
  if (error) throw error;
  return data as OrgSettings | null;
}

export async function saveSettings(fields: Omit<OrgSettings, 'term'>): Promise<void> {
  const { data, error } = await db().from('org_settings').update(fields).eq('id', true).select('id');
  if (error) throw error;
  nothingSaved(data);
}

// ---------- Divisions ----------
export async function listDivisions(): Promise<DivisionRow[]> {
  const { data, error } = await db()
    .from('org_divisions')
    .select('slug, name, description, sort_order')
    .order('sort_order')
    .order('slug');
  if (error) throw error;
  return (data ?? []) as DivisionRow[];
}

export async function createDivision(row: DivisionRow): Promise<void> {
  const { error } = await db().from('org_divisions').insert(row);
  if (error) throw error;
}

export async function updateDivision(
  slug: string,
  fields: Pick<DivisionRow, 'name' | 'description' | 'sort_order'>
): Promise<void> {
  const { data, error } = await db().from('org_divisions').update(fields).eq('slug', slug).select('slug');
  if (error) throw error;
  nothingSaved(data);
}

export async function deleteDivision(slug: string): Promise<void> {
  const { data, error } = await db().from('org_divisions').delete().eq('slug', slug).select('slug');
  if (error) throw error;
  nothingSaved(data);
}

// ---------- History ----------
export async function listHistory(): Promise<HistoryRow[]> {
  const { data, error } = await db()
    .from('org_history')
    .select('id, year, title, body, sort_order')
    .order('sort_order')
    .order('year');
  if (error) throw error;
  return (data ?? []) as HistoryRow[];
}

export async function createHistory(row: Omit<HistoryRow, 'id'>): Promise<void> {
  const { error } = await db().from('org_history').insert(row);
  if (error) throw error;
}

export async function updateHistory(
  id: string,
  fields: Pick<HistoryRow, 'year' | 'title' | 'body' | 'sort_order'>
): Promise<void> {
  const { data, error } = await db().from('org_history').update(fields).eq('id', id).select('id');
  if (error) throw error;
  nothingSaved(data);
}

export async function deleteHistory(id: string): Promise<void> {
  const { data, error } = await db().from('org_history').delete().eq('id', id).select('id');
  if (error) throw error;
  nothingSaved(data);
}

// ---------- Members ----------
export async function listMembers(term: string): Promise<MemberRow[]> {
  const { data, error } = await db()
    .from('org_members')
    .select('id, name, role, division, photo_url, term, sort_order')
    .eq('term', term)
    .order('sort_order')
    .order('name');
  if (error) throw error;
  return (data ?? []) as MemberRow[];
}

/** Every term that has members, newest first. */
export async function listTerms(): Promise<string[]> {
  const { data, error } = await db().from('org_members').select('term');
  if (error) throw error;
  const terms = new Set((data ?? []).map((r: { term: string }) => r.term));
  return [...terms].sort((a, b) => b.localeCompare(a));
}

export async function createMember(row: MemberRow): Promise<void> {
  const { error } = await db().from('org_members').insert(row);
  if (error) throw error;
}

export async function updateMember(
  id: string,
  fields: Partial<Pick<MemberRow, 'name' | 'role' | 'division' | 'photo_url' | 'sort_order'>>
): Promise<void> {
  const { data, error } = await db().from('org_members').update(fields).eq('id', id).select('id');
  if (error) throw error;
  nothingSaved(data);
}

export async function deleteMember(id: string): Promise<void> {
  const { data, error } = await db().from('org_members').delete().eq('id', id).select('id');
  if (error) throw error;
  nothingSaved(data);
}

// ---------- Photos ----------
export async function uploadMemberPhoto(memberId: string, blob: Blob): Promise<{ path: string; url: string }> {
  // A unique name per upload means files can be cached forever and replaced safely.
  const path = `org/${memberId}/${Date.now()}-photo.${extensionFor(blob)}`;
  const { error } = await db()
    .storage.from('content')
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw error;
  return { path, url: db().storage.from('content').getPublicUrl(path).data.publicUrl };
}

/**
 * Deletes a photo file, unless another member row (for example the same person in an earlier term,
 * after a copy) still uses it. When unsure, the file is kept; the media library finds strays.
 */
export async function discardPhoto(fileUrl: string | null, exceptId: string): Promise<void> {
  if (!fileUrl) return;
  try {
    const { count, error } = await db()
      .from('org_members')
      .select('id', { count: 'exact', head: true })
      .eq('photo_url', fileUrl)
      .neq('id', exceptId);
    if (error || (count ?? 0) > 0) return;
  } catch {
    return;
  }
  await removeFiles([pathFromUrl(fileUrl)]);
}

// ---------- New term ----------
export async function startNewTerm(
  term: string,
  copy: boolean
): Promise<{ from: string; to: string; copied: number }> {
  const { data, error } = await db().rpc('start_new_term', { p_term: term, p_copy: copy });
  if (error) throw error;
  return data as { from: string; to: string; copied: number };
}

// ---------- Messages ----------
export function orgError(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  const msg = e?.message ?? '';

  if (msg.includes('same_term')) return 'That is already the current term.';
  if (msg.includes('term_exists')) return 'Members already exist for that term name. Choose another name.';
  if (msg.includes('invalid_term')) return 'The term name must be 1–30 characters.';

  if (e?.code === '23503')
    return 'This division still has members, possibly in an earlier term. Move or delete them first.';
  if (e?.code === '23505') return 'That web address is already used. Change it.';
  if (e?.code === '23514') {
    if (msg.includes('slug_format'))
      return 'The web address may only use lowercase letters, numbers and single hyphens.';
    if (msg.includes('storage_url')) return 'That image address is not allowed.';
    return 'One of the fields is too long or not valid.';
  }
  return contentError(err);
}