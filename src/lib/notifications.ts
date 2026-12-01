// src/lib/notifications.ts
// Loads the notification list and remembers what has been seen.
// The database decides which likes a person may see. This file only displays them.
import { url } from './url';

export interface NotifItem {
  id: string;
  kind: 'update' | 'like';
  at: string;        // ISO time
  title: string;
  text: string;
  href?: string;     // path inside the site
  image?: string;
}

const CACHE_KEY = 'dekavela:notif-cache';
const TTL = 90_000; // a loaded list is reused for 90 seconds

function hasStoredSession() {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.endsWith('-auth-token'));
  } catch {
    return false;
  }
}

/** The signed-in account, or null. The Supabase library is only downloaded when someone is signed in. */
export async function currentUserId(): Promise<string | null> {
  if (!hasStoredSession()) return null;
  try {
    const { getSession } = await import('./auth');
    return (await getSession())?.user.id ?? null;
  } catch {
    return null;
  }
}

// ----- Seen marker (per account, per browser) -----
const seenKey = (userId: string | null) => `dekavela:notif-seen:${userId ?? 'guest'}`;

/** When notifications were last opened. The first ever visit counts as "seen", so nobody starts with a dot. */
export function getSeen(userId: string | null): number {
  try {
    const raw = localStorage.getItem(seenKey(userId));
    const n = raw ? Number(raw) : NaN;
    if (Number.isFinite(n)) return n;
    const now = Date.now();
    localStorage.setItem(seenKey(userId), String(now));
    return now;
  } catch {
    return Date.now();
  }
}

export function setSeen(userId: string | null, items: NotifItem[]) {
  const newest = items.reduce((m, i) => Math.max(m, Date.parse(i.at) || 0), 0);
  try {
    // max() so a server clock that runs ahead cannot leave an item "new" forever
    localStorage.setItem(seenKey(userId), String(Math.max(Date.now(), newest)));
  } catch {
    /* ignore */
  }
}

// ----- Loading -----
async function fetchUpdates(): Promise<NotifItem[]> {
  try {
    const res = await fetch(url('updates.json'), { cache: 'no-cache' });
    if (!res.ok) return [];
    const rows = (await res.json()) as { id: string; at: string; message: string }[];
    return rows.map((r) => ({
      id: `u:${r.id}`,
      kind: 'update' as const,
      at: r.at,
      title: 'Website updated',
      text: r.message,
    }));
  } catch {
    return [];
  }
}

interface LikeRow {
  at: string;
  post_slug: string;
  post_title: string;
  thumb_url: string | null;
  actor_name: string | null;
}

async function fetchLikes(): Promise<NotifItem[]> {
  try {
    const { supabase } = await import('./supabase/client');
    if (!supabase) return [];
    const { data, error } = await supabase.rpc('my_notifications', { p_limit: 40 });
    if (error || !data) return [];
    return (data as LikeRow[]).map((r) => ({
      id: `l:${r.post_slug}:${r.at}`,
      kind: 'like' as const,
      at: r.at,
      title: r.actor_name ?? 'Someone',
      text: `liked “${r.post_title}”`,
      href: `gallery/${r.post_slug}/`,
      image: r.thumb_url ?? undefined,
    }));
  } catch {
    return [];
  }
}

export async function loadNotifications(force = false): Promise<{ userId: string | null; items: NotifItem[] }> {
  const userId = await currentUserId();

  if (!force) {
    try {
      const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (c && c.u === userId && Date.now() - c.t < TTL) return { userId, items: c.items as NotifItem[] };
    } catch {
      /* ignore */
    }
  }

  const [updates, likes] = await Promise.all([fetchUpdates(), userId ? fetchLikes() : Promise.resolve([])]);
  const items = [...updates, ...likes]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 60);

  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ u: userId, t: Date.now(), items }));
  } catch {
    /* ignore */
  }
  return { userId, items };
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d ago`;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));
}