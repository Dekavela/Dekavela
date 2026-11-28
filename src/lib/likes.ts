// src/lib/likes.ts
import { supabase } from './supabase/client';

export interface LikeState {
  liked: boolean;
  like_count: number;
}

export const likesAvailable = supabase !== null;

const STORAGE_KEY = 'dekavela:client-id';
let memoryId: string | null = null;

export function makeUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // crypto.randomUUID needs https; this fallback also works over http on a local network.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** A random ID for this browser. It is NOT an identity: it only stops repeat likes. */
export function getClientId(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && /^[0-9a-f-]{36}$/i.test(saved)) return saved;
    const id = makeUuid();
    localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    // Storage blocked (private mode): keep an in-memory ID for this page visit.
    return (memoryId ??= makeUuid());
  }
}

export async function fetchLikeState(slug: string): Promise<LikeState> {
  if (!supabase) throw new Error('not_configured');
  const { data, error } = await supabase.rpc('get_like_state', {
    p_slug: slug,
    p_client: getClientId(),
  });
  if (error) throw error;
  return data as LikeState;
}

export async function toggleLike(slug: string): Promise<LikeState> {
  if (!supabase) throw new Error('not_configured');
  const { data, error } = await supabase.rpc('toggle_like', {
    p_slug: slug,
    p_client: getClientId(),
  });
  if (error) throw error;
  return data as LikeState;
}