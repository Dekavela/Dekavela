// src/pages/search-index.json.ts
import type { APIRoute } from 'astro';
import { getAllPosts } from '../lib/data/posts';
import { getAllEvents } from '../lib/data/events';
import { formatDateRange } from '../lib/format';
import { normalizeSearch } from '../lib/text';
import { url } from '../lib/url';

export const GET: APIRoute = () => {
  const posts = getAllPosts().map((p) => ({
    type: 'post',
    title: p.title,
    url: url(`gallery/${p.slug}/`),
    meta: `${p.categoryName} · ${p.year}`,
    text: normalizeSearch(
      [p.title, p.description.join(' '), p.author, p.categoryName, p.tags.join(' ')].join(' ')
    ),
  }));

  const events = getAllEvents().map((e) => ({
    type: 'event',
    title: e.title,
    url: url(`events/${e.slug}/`),
    meta: `${formatDateRange(e.start, e.end)} · ${e.location}`,
    text: normalizeSearch(
      [e.title, e.summary, e.description.join(' '), e.location, (e.organizers ?? []).join(' ')].join(' ')
    ),
  }));

  return new Response(JSON.stringify([...posts, ...events]), {
    headers: { 'Content-Type': 'application/json' },
  });
};