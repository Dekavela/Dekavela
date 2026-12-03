// src/lib/notifications.ts
// Loads the notification list and remembers what has been seen.
// The database decides which likes, registrations and review notices a person may see.
// This file only displays them.
import { url } from './url';

export interface Actor {
  name: string | null;    // null = a visitor who was not signed in
  avatar: string | null;
}

export type NotifKind = 'update' | 'post' | 'event' | 'like' | 'comment' | 'signup' | 'review' | 'autopub';

export interface NotifItem {
  id: string;
  kind: NotifKind;
  at: string;             // ISO time
  title: string;
  text: string;
  href?: string;          // path inside the site
  image?: string;
  actors?: Actor[];       // likes, sign-ups, reviews: up to 10 people
  total?: number;         // likes: how many in total
  sub?: string;           // review notices: 'post', 'event' or 'product'
  pending?: boolean;      // review notices: still waiting for a decision
}

export interface Loaded {
  userId: string | null;
  staff: boolean;         // Editor or above (decides whether the Likes tab shows)
  admin: boolean;         // Admin or Owner (decides whether the Admin tab shows)
  items: NotifItem[];
}

const CACHE_KEY = 'dekavela:notif-cache-3';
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

/** Only decides which tabs to SHOW. The database decides what is actually returned. */
async function accessFlags(): Promise<{ staff: boolean; admin: boolean }> {
  try {
    const { getMyAccess } = await import('./access');
    const a = await getMyAccess();
    return {
      staff: !!a && a.role !== 'user',
      admin: !!a && a.permissions.includes('notifications.all'),
    };
  } catch {
    return { staff: false, admin: false };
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
interface PublicRow {
  id: string;
  kind: 'update' | 'post' | 'event';
  at: string;
  title: string;
  text: string;
  href?: string;
  image?: string;
}

async function fetchPublic(): Promise<NotifItem[]> {
  try {
    const res = await fetch(url('updates.json'), { cache: 'no-cache' });
    if (!res.ok) return [];
    return (await res.json()) as PublicRow[];
  } catch {
    return [];
  }
}

interface ServerRow {
  n_kind: 'like' | 'comment' | 'signup' | 'review' | 'autopub';
  n_at: string;
  n_slug: string | null;
  n_title: string | null;
  n_thumb: string | null;
  n_total: number | string;
  n_actors: Actor[] | null;
  n_pending: boolean | null;
  n_sub: string | null;
  n_extra: string | null;
}

async function fetchPrivate(): Promise<NotifItem[]> {
  try {
    const { supabase } = await import('./supabase/client');
    if (!supabase) return [];
    const { data, error } = await supabase.rpc('my_notifications', { p_limit: 40 });
    if (error || !data) return [];

    return (data as ServerRow[]).map((r): NotifItem => {
      const actors = r.n_actors ?? [];

      if (r.n_kind === 'signup') {
        return {
          id: `s:${r.n_at}`,
          kind: 'signup',
          at: r.n_at,
          title: actors[0]?.name ?? 'Someone',
          text: 'registered',
          href: 'admin/users/',
          actors,
          total: 1,
        };
      }

      if (r.n_kind === 'comment') {
        const section = r.n_sub === 'event' ? 'events' : 'gallery';
        return {
          id: `c:${r.n_sub}:${r.n_slug}`,
          kind: 'comment',
          at: r.n_at,
          title: r.n_title ?? '',
          text: r.n_extra ?? '',
          href: `${section}/${r.n_slug}/#comments`,
          image: r.n_thumb ?? undefined,
          actors,
          total: Number(r.n_total),
          sub: r.n_sub ?? undefined,
        };
      }

      if (r.n_kind === 'review' || r.n_kind === 'autopub') {
        return {
          id: `${r.n_kind}:${r.n_at}:${r.n_title}`,
          kind: r.n_kind,
          at: r.n_at,
          title: r.n_title ?? '',
          text: '',
          href: 'admin/review/',
          image: r.n_thumb ?? undefined,
          actors,
          sub: r.n_slug ?? undefined,
          pending: !!r.n_pending,
        };
      }

      return {
        id: `l:${r.n_slug}`,           // stable per post, so an opened group stays open after a refresh
        kind: 'like',
        at: r.n_at,
        title: r.n_title ?? '',
        text: '',
        href: `gallery/${r.n_slug}/`,
        image: r.n_thumb ?? undefined,
        actors,
        total: Number(r.n_total),
      };
    });
  } catch {
    return [];
  }
}

export async function loadNotifications(force = false): Promise<Loaded> {
  const userId = await currentUserId();

  if (!force) {
    try {
      const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (c && c.u === userId && Date.now() - c.t < TTL) {
        return { userId, staff: !!c.staff, admin: !!c.admin, items: c.items as NotifItem[] };
      }
    } catch {
      /* ignore */
    }
  }

  const [pub, priv, flags] = await Promise.all([
    fetchPublic(),
    userId ? fetchPrivate() : Promise.resolve([] as NotifItem[]),
    userId ? accessFlags() : Promise.resolve({ staff: false, admin: false }),
  ]);
  const items = [...pub, ...priv]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 80);

  try {
    sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ u: userId, t: Date.now(), items, staff: flags.staff, admin: flags.admin })
    );
  } catch {
    /* ignore */
  }
  return { userId, staff: flags.staff, admin: flags.admin, items };
}

/** Changes whenever something in the list changes (used to decide whether to redraw). */
export const signature = (items: NotifItem[]) =>
  items.map((i) => `${i.id}@${i.at}#${i.total ?? ''}${i.pending ? 'p' : ''}`).join('|');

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