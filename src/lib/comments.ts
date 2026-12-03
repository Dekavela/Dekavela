// src/lib/comments.ts
// Everything the comment screens ask of Supabase. The database re-checks every action:
// who may post, who may delete, the length, the speed limit and the blocks.
import { supabase } from './supabase/client';

export type TargetKind = 'post' | 'event';

export interface CommentRow {
  id: string;
  at: string;            // kept exactly as the database wrote it, so paging by time is exact
  body: string;
  name: string | null;
  avatar: string | null;
  mine: boolean;
}

function db() {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

interface Raw {
  c_id: string;
  c_at: string;
  c_body: string;
  c_name: string | null;
  c_avatar: string | null;
  c_mine: boolean;
  c_total: number | string;
}

export async function fetchComments(
  kind: TargetKind,
  slug: string,
  before: string | null,
  limit = 10
): Promise<{ rows: CommentRow[]; total: number }> {
  const { data, error } = await db().rpc('get_comments', {
    p_kind: kind,
    p_slug: slug,
    p_before: before,
    p_limit: limit,
  });
  if (error) throw error;
  const rows = (data ?? []) as Raw[];
  return {
    rows: rows.map((r) => ({
      id: r.c_id,
      at: r.c_at,
      body: r.c_body,
      name: r.c_name,
      avatar: r.c_avatar,
      mine: r.c_mine,
    })),
    total: rows.length > 0 ? Number(rows[0].c_total) : 0,
  };
}

export async function postComment(kind: TargetKind, slug: string, body: string): Promise<CommentRow> {
  const { data, error } = await db().rpc('add_comment', { p_kind: kind, p_slug: slug, p_body: body });
  if (error) throw error;
  const d = data as CommentRow;
  return { id: d.id, at: d.at, body: d.body, name: d.name, avatar: d.avatar, mine: true };
}

export async function removeComment(id: string): Promise<void> {
  const { error } = await db().rpc('delete_comment', { p_id: id });
  if (error) throw error;
}

// ---------- Moderation (Admins and Owners) ----------
export interface ModComment {
  id: string;
  at: string;
  body: string;
  userId: string;
  name: string | null;
  kind: TargetKind;
  slug: string;
  title: string | null;
  blocked: boolean;
}

interface ModRaw {
  c_id: string;
  c_at: string;
  c_body: string;
  c_user: string;
  c_name: string | null;
  c_kind: TargetKind;
  c_slug: string;
  c_title: string | null;
  c_blocked: boolean;
  c_total: number | string;
}

export async function listAllComments(
  offset: number,
  limit: number
): Promise<{ rows: ModComment[]; total: number }> {
  const { data, error } = await db().rpc('admin_comments', { p_limit: limit, p_offset: offset });
  if (error) throw error;
  const rows = (data ?? []) as ModRaw[];
  return {
    rows: rows.map((r) => ({
      id: r.c_id,
      at: r.c_at,
      body: r.c_body,
      userId: r.c_user,
      name: r.c_name,
      kind: r.c_kind,
      slug: r.c_slug,
      title: r.c_title,
      blocked: r.c_blocked,
    })),
    total: rows.length > 0 ? Number(rows[0].c_total) : 0,
  };
}

export async function listBlocked(): Promise<{ userId: string; name: string | null; at: string }[]> {
  const { data, error } = await db().rpc('admin_blocked');
  if (error) throw error;
  return ((data ?? []) as { b_user: string; b_name: string | null; b_at: string }[]).map((r) => ({
    userId: r.b_user,
    name: r.b_name,
    at: r.b_at,
  }));
}

export async function setBlocked(userId: string, blocked: boolean): Promise<void> {
  const { error } = await db().rpc('set_comment_block', { p_user: userId, p_block: blocked });
  if (error) throw error;
}

export function commentError(err: unknown): string {
  const msg = (err as { message?: string } | null)?.message ?? '';
  if (msg.includes('too_fast')) return 'Please wait a few seconds before commenting again.';
  if (msg.includes('rate_limited')) return 'You have posted a lot of comments. Please try again later.';
  if (msg.includes('duplicate')) return 'You already posted that comment.';
  if (msg.includes('blocked')) return 'You can no longer comment on this website.';
  if (msg.includes('invalid_input')) return 'A comment must be between 1 and 500 characters.';
  if (msg.includes('not_signed_in')) return 'Please sign in first.';
  if (msg.includes('not_found')) return 'That comment no longer exists.';
  if (msg.includes('user_not_found')) return 'That account no longer exists.';
  if (msg.includes('not_allowed')) return 'You do not have permission to do that.';
  return 'Something went wrong. Please try again.';
}