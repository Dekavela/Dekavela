// src/pages/sitemap.xml.ts
// A list of every public page, for search engines.
import type { APIRoute } from 'astro';
import { url } from '../lib/url';
import { getAllPosts, getCategories, getTags } from '../lib/data/posts';
import { getAllEvents, getArchiveYears } from '../lib/data/events';
import { getAllProducts, getProductCategories } from '../lib/data/products';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL('https://dekavela.github.io');
  const abs = (path: string) => new URL(url(path), origin).href;

  const entries: { loc: string; lastmod?: string }[] = [
    ...['', 'about/', 'events/', 'events/archive/', 'gallery/', 'marketplace/', 'archive/', 'privacy/'].map(
      (p) => ({ loc: abs(p) })
    ),
    ...getAllEvents().map((e) => ({ loc: abs(`events/${e.slug}/`), lastmod: e.start.slice(0, 10) })),
    ...getArchiveYears().map((y) => ({ loc: abs(`events/archive/${y.year}/`) })),
    ...getAllPosts().map((p) => ({ loc: abs(`gallery/${p.slug}/`), lastmod: p.date.slice(0, 10) })),
    ...getCategories().filter((c) => c.count > 0).map((c) => ({ loc: abs(`gallery/category/${c.slug}/`) })),
    ...getTags().map((t) => ({ loc: abs(`gallery/tag/${t.slug}/`) })),
    ...getAllProducts().map((p) => ({ loc: abs(`marketplace/${p.slug}/`), lastmod: p.date.slice(0, 10) })),
    ...getProductCategories().filter((c) => c.count > 0).map((c) => ({ loc: abs(`marketplace/category/${c.slug}/`) })),
  ];

  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    entries
      .map((e) => `  <url><loc>${esc(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}</url>`)
      .join('\n') +
    `\n</urlset>\n`;

  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};