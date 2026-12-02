// src/lib/admin-activity.ts
// Reads the activity log. The database only returns it to people with the audit.view permission.
import { supabase } from './supabase/client';

export type Group = '' | 'content' | 'roles' | 'site';

export interface AuditRow {
  at: string;
  action: string;
  actor: string | null;
  target: string | null;
  details: Record<string, unknown>;
}

interface Raw {
  a_at: string;
  a_action: string;
  a_actor: string | null;
  a_target: string | null;
  a_details: Record<string, unknown> | null;
  a_total: number | string;
}

export async function listActivity(
  group: Group,
  offset: number,
  limit: number
): Promise<{ rows: AuditRow[]; total: number }> {
  if (!supabase) throw new Error('not_configured');
  const { data, error } = await supabase.rpc('audit_feed', {
    p_group: group || null,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) throw error;
  const rows = (data ?? []) as Raw[];
  return {
    rows: rows.map((r) => ({
      at: r.a_at,
      action: r.a_action,
      actor: r.a_actor,
      target: r.a_target,
      details: r.a_details ?? {},
    })),
    total: rows.length > 0 ? Number(rows[0].a_total) : 0,
  };
}

export function activityError(err: unknown): string {
  const msg = (err as { message?: string } | null)?.message ?? '';
  if (msg.includes('not_allowed')) return 'You do not have permission to see the activity log.';
  return 'Something went wrong. Please try again.';
}