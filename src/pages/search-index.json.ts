// src/pages/search-index.json.ts
// The search index downloaded (only when someone searches) by the archive page.
// Descriptions are capped so the file stays small as the archive grows. If it ever passes a few
// thousand entries, the next step is a chunked static search tool such as Pagefind.
import type { APIRoute } from 'astro';
import { getAllPosts } from '../lib/data/posts';
import { getAllEvents } from '../lib/data/events';
import { getAllProducts } from '../lib/data/products';
import { formatDateRange } from '../lib/format';
import { formatPrice } from '../lib/product-meta';
import { normalizeSearch } from '../lib/text';
import { url } from '../lib/url';

const clip = (s: string) => s.slice(0, 400);

export const GET: APIRoute = () => {
  const posts = getAllPosts().map((p) => ({
    type: 'post',
    title: p.title,
    url: url(`gallery/${p.slug}/`),
    meta: `${p.categoryName} · ${p.year}`,
    text: normalizeSearch(
      [p.title, clip(p.description.join(' ')), p.author, p.categoryName, p.tags.join(' ')].join(' ')
    ),
  }));

  const events = getAllEvents().map((e) => ({
    type: 'event',
    title: e.title,
    url: url(`events/${e.slug}/`),
    meta: `${formatDateRange(e.start, e.end)} · ${e.location}`,
    text: normalizeSearch(
      [e.title, e.summary, clip(e.description.join(' ')), e.location, (e.organizers ?? []).join(' ')].join(' ')
    ),
  }));

  const products = getAllProducts().map((p) => ({
    type: 'product',
    title: p.name,
    url: url(`marketplace/${p.slug}/`),
    meta: `${p.categoryName} · ${formatPrice(p.priceIdr)}`,
    text: normalizeSearch([p.name, clip(p.description.join(' ')), p.categoryName].join(' ')),
  }));

  return new Response(JSON.stringify([...posts, ...events, ...products]), {
    headers: { 'Content-Type': 'application/json' },
  });
};