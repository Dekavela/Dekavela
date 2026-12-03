// src/lib/access.ts
// Talks to the permission functions in the database.
// What this file returns only decides what the interface SHOWS.
// The database re-checks every real action, so editing this in the browser gains nothing.
import { supabase } from './supabase/client';
import { getSession } from './auth';

export type Role = 'user' | 'editor' | 'admin' | 'super_admin';
export const ROLES: Role[] = ['user', 'editor', 'admin', 'super_admin'];

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Owner',
  admin: 'Admin',
  editor: 'Editor',
  user: 'Member',
};
export const roleLabel = (r: string) => ROLE_LABELS[r] ?? r;

const PERMISSION_LABELS: Record<string, string> = {
  'posts.create': 'Create posts',
  'posts.edit': 'Edit posts',
  'posts.publish': 'Publish posts',
  'posts.delete': 'Delete posts',
  'events.create': 'Create events',
  'events.edit': 'Edit events',
  'events.publish': 'Publish events',
  'events.delete': 'Delete events',
  'products.create': 'Add products',
  'products.edit': 'Edit products',
  'products.publish': 'Publish products',
  'products.delete': 'Delete products',
  'uploads.write': 'Upload images',
  'categories.manage': 'Manage categories',
  'users.view': 'View accounts',
  'users.set_editor': 'Manage Editors',
  'users.set_admin': 'Manage Admins and Owners',
  'settings.manage': 'Change site settings',
  'site.publish': 'Publish the website',
  'audit.view': 'View activity log',
  'notifications.all': 'See all likes',
  'media.manage': 'Manage media library',
  'org.manage': 'Edit the About page',
  'comments.moderate': 'Moderate comments',
};

/** Friendly name for a permission. Unknown ones become "Some thing" from "some.thing". */
export const permissionLabel = (p: string) => {
  if (PERMISSION_LABELS[p]) return PERMISSION_LABELS[p];
  const text = p.replace(/[._]/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export interface Access {
  userId: string;
  role: Role;
  permissions: string[];
}

export const can = (access: Access | null, permission: string) =>
  !!access && access.permissions.includes(permission);

async function loadAccess(): Promise<Access | null> {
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

// The page and the admin menu both ask at the same moment. They share one answer for a few seconds.
let accessCache: { at: number; promise: Promise<Access | null> } | null = null;

export function getMyAccess(): Promise<Access | null> {
  if (accessCache && Date.now() - accessCache.at < 5000) return accessCache.promise;
  const promise = loadAccess();
  accessCache = { at: Date.now(), promise };
  return promise;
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