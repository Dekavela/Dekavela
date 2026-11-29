// src/lib/admin-stats.ts
import { supabase } from './supabase/client';

export interface DashboardStats {
  posts_published: number;
  posts_draft: number;
  events_upcoming: number;
  events_draft: number;
  products_published: number;
  products_draft: number;
  likes_total: number;
  users_total: number | null; // only admins get this
}

export async function fetchStats(): Promise<DashboardStats> {
  if (!supabase) throw new Error('not_configured');
  const { data, error } = await supabase.rpc('dashboard_stats');
  if (error) throw error;
  return data as DashboardStats;
}