// src/lib/admin-events.ts
// Everything the events screens ask of Supabase. The database re-checks each action
// against the signed-in person's permissions, whatever this file does.
import { supabase } from './supabase/client';
import { contentError } from './admin-posts';

export interface ScheduleItem {
  time: string;
  title: string;
}

export interface EventRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  location: string;
  cover_url: string | null;
  schedule: ScheduleItem[];
  organizers: string[];
  status: 'draft' | 'pending' | 'scheduled' | 'published';
  auto_publish_at: string | null;
  scheduled_at: string | null;
  review_note: string | null;
  updated_at: string;
}

export type EventSummary = Pick<
  EventRow,
  'id' | 'slug' | 'title' | 'location' | 'starts_at' | 'ends_at' | 'status' | 'updated_at'
>;

export type EventInput = Omit<
  EventRow,
  'id' | 'slug' | 'updated_at' | 'auto_publish_at' | 'review_note' | 'scheduled_at'
> & {
  review_note?: string | null;
  scheduled_at?: string | null;
};

function db() {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

// ---------- Reading ----------
export async function listEvents(opts: {
  status: '' | 'draft' | 'published';
  search: string;
  offset: number;
  limit: number;
}): Promise<{ rows: EventSummary[]; total: number }> {
  let q = db()
    .from('events')
    .select('id, slug, title, location, starts_at, ends_at, status, updated_at', { count: 'exact' });
  if (opts.status) q = q.eq('status', opts.status);
  if (opts.search) q = q.ilike('title', `%${opts.search.replace(/[\\%_]/g, '\\$&')}%`);
  const { data, error, count } = await q
    .order('starts_at', { ascending: false })
    .range(opts.offset, opts.offset + opts.limit - 1);
  if (error) throw error;
  return { rows: (data ?? []) as EventSummary[], total: count ?? 0 };
}

export async function getEvent(id: string): Promise<EventRow | null> {
  const { data, error } = await db().from('events').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as EventRow | null;
}

// ---------- Writing ----------
export async function createEvent(row: EventInput & { id: string; slug: string }): Promise<EventRow> {
  const { data, error } = await db().from('events').insert(row).select('*').single();
  if (error) throw error;
  return data as EventRow;
}

export async function updateEvent(id: string, row: EventInput): Promise<EventRow> {
  const { data, error } = await db().from('events').update(row).eq('id', id).select('*');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not_saved');
  return data[0] as EventRow;
}

export async function deleteEvent(id: string): Promise<void> {
  const { data, error } = await db().from('events').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not_saved');
}

export async function uploadEventCover(
  eventId: string,
  blob: Blob,
  ext: string
): Promise<{ path: string; url: string }> {
  const path = `events/${eventId}/${Date.now()}-cover.${ext}`;
  const { error } = await db()
    .storage.from('content')
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw error;
  return { path, url: db().storage.from('content').getPublicUrl(path).data.publicUrl };
}

// ---------- Helpers ----------
export type TimeStatus = 'upcoming' | 'ongoing' | 'completed';

/** Same rule the public site uses (see src/lib/data/events.ts). */
export function computeStatus(startsAt: string, endsAt: string | null, now = new Date()): TimeStatus {
  const start = new Date(startsAt);
  const jakartaDay = new Date(start.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const end = new Date(endsAt ?? `${jakartaDay}T23:59:59+07:00`);
  if (now < start) return 'upcoming';
  if (now <= end) return 'ongoing';
  return 'completed';
}

// The form works in Jakarta time; the database stores UTC.
export const toJakartaInput = (iso: string) =>
  new Date(new Date(iso).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16);
export const fromJakartaInput = (value: string) => new Date(`${value}:00+07:00`).toISOString();

/** "A, B, a" -> ["A", "B"] (trimmed, no empty items, no case-insensitive duplicates). */
export function parseList(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(',')) {
    const item = raw.trim();
    if (item && !seen.has(item.toLowerCase())) {
      seen.add(item.toLowerCase());
      out.push(item);
    }
  }
  return out;
}

export function eventError(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  const msg = e?.message ?? '';

  if (msg.includes('invalid_schedule'))
    return 'Each schedule row needs a time (up to 20 characters) and a title (up to 150).';
  if (msg.includes('invalid_organizers')) return 'Each organizer name can be up to 80 characters.';
  if (e?.code === '23505') return 'That web address is already used by another event. Change the slug.';
  if (e?.code === '23514') {
    if (msg.includes('events_dates_order')) return 'The end must not be before the start.';
    if (msg.includes('events_slug_format'))
      return 'That web address is not allowed. Use lowercase letters, numbers and hyphens, and not "archive".';
  }
  return contentError(err);
}