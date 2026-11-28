// src/lib/access.ts
// Talks to the permission functions in the database.
// What this file returns only decides what the interface SHOWS.
// The database re-checks every real action, so editing this in the browser gains nothing.
import { supabase } from './supabase/client';
import { getSession } from './auth';

export type Role = 'user' | 'editor' | 'admin' | 'super_admin';
export const ROLES: Role[] = ['user', 'editor', 'admin', 'super_admin'];

export const roleLabel = (r: string) =>
  r === 'super_admin' ? 'Super admin' : r.charAt(0).toUpperCase() + r.slice(1);

export interface Access {
  userId: string;
  role: Role;
  permissions: string[];
}

export const can = (access: Access | null, permission: string) =>
  !!access && access.permissions.includes(permission);

export async function getMyAccess(): Promise<Access | null> {
  if (!supabase) return null;
  const session = await getSession();
  if (!session) return null;
  const { data, error } = await supabase.rpc('my_access');
  if (error || !data) return null;
  return {
    userId: session.user.id,
    role: data.role as Role,
    permissions: (data.permissions ?? []) as string[],
  };
}

export interface AdminUser {
  id: string;
  email: string;
  display_name: string;
  role: Role;
  created_at: string;
  total: number;
}

export async function listUsers(search: string, offset: number, limit = 20): Promise<AdminUser[]> {
  if (!supabase) throw new Error('not_configured');
  const { data, error } = await supabase.rpc('admin_list_users', {
    p_search: search || null,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) throw error;
  return ((data ?? []) as AdminUser[]).map((u) => ({ ...u, total: Number(u.total) }));
}

export async function setUserRole(userId: string, role: Role): Promise<void> {
  if (!supabase) throw new Error('not_configured');
  const { error } = await supabase.rpc('set_user_role', { p_user: userId, p_role: role });
  if (error) throw error;
}

export function roleErrorMessage(err: unknown): string {
  const msg = (err as { message?: string } | null)?.message ?? '';
  if (msg.includes('not_allowed')) return 'You do not have permission to do that.';
  if (msg.includes('cannot_change_own_role')) return 'You cannot change your own role.';
  if (msg.includes('user_not_found')) return 'That account no longer exists.';
  if (msg.includes('invalid_role')) return 'That role is not valid.';
  return 'Something went wrong. Please try again.';
}