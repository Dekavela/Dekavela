// src/pages/updates.json.ts
// What the notification panel shows to everyone: recent commits plus new posts and events.
// Built at deploy time, so a notice exists only once its page is live.
import type { APIRoute } from 'astro';
import commits from '../data/generated/updates.json';
import { getAllPosts } from '../lib/data/posts';
import { getAllEvents } from '../lib/data/events';

const PER_KIND = 15;
const newest = (a: { liveAt?: string }, b: { liveAt?: string }) =>
  Date.parse(b.liveAt!) - Date.parse(a.liveAt!);

export const GET: APIRoute = () => {
  const updates = (commits as { id: string; at: string; message: string }[]).map((c) => ({
    id: `u:${c.id}`,
    kind: 'update',
    at: c.at,
    title: 'Website updated',
    text: c.message,
  }));

  const posts = getAllPosts()
    .filter((p) => p.liveAt)
    .sort(newest)
    .slice(0, PER_KIND)
    .map((p) => ({
      id: `p:${p.slug}`,
      kind: 'post',
      at: p.liveAt!,
      title: 'New post',
      text: p.title,
      href: `gallery/${p.slug}/`,
      image: p.thumb ?? p.image,
    }));

  const events = getAllEvents()
    .filter((e) => e.liveAt)
    .sort(newest)
    .slice(0, PER_KIND)
    .map((e) => ({
      id: `e:${e.slug}`,
      kind: 'event',
      at: e.liveAt!,
      title: 'New event',
      text: e.title,
      href: `events/${e.slug}/`,
      image: e.cover,
    }));

  return new Response(JSON.stringify([...updates, ...posts, ...events]), {
    headers: { 'Content-Type': 'application/json' },
  });
};