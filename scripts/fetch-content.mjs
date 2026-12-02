// scripts/fetch-content.mjs
// Downloads published content from Supabase into src/data/generated/content.json.
// Uses only the PUBLIC key. Row Level Security guarantees it can only see published rows.
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

try {
  process.loadEnvFile('.env'); // local development. In GitHub the variables are already set.
} catch {
  /* no .env file: fine */
}

const BASE = (process.env.PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
const KEY = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const OUT_DIR = 'src/data/generated';
const OUT = `${OUT_DIR}/content.json`;

// On your computer an old snapshot is a fine fallback.
// On GitHub there is none, so a failure stops the build and the live site stays untouched.
function bail(message) {
  if (existsSync(OUT)) {
    console.warn(`[content] ${message}\n[content] Using the previous snapshot instead.`);
    process.exit(0);
  }
  console.error(`[content] ${message}`);
  process.exit(1);
}

if (!BASE || !KEY) {
  bail('PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY are not set (.env locally, repository variables on GitHub).');
}

const headers = { apikey: KEY };
if (KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${KEY}`; // legacy JWT-style keys

async function fetchAll(table, query) {
  const PAGE = 1000;
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const res = await fetch(`${BASE}/rest/v1/${table}?${query}&limit=${PAGE}&offset=${offset}`, { headers });
    if (!res.ok) throw new Error(`${table}: HTTP ${res.status} ${await res.text()}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

// The site's date helpers expect ISO strings with a +07:00 offset (Jakarta time).
function toJakarta(iso) {
  const shifted = new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 19) + '+07:00';
}

const paragraphs = (text) =>
  String(text ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

try {
    // Fetched BEFORE the content, so a change that lands during the build is noticed by the next check.
  const stamp = await fetch(`${BASE}/rest/v1/rpc/content_stamp`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: '{}',
  })
    .then((r) => (r.ok ? r.json() : ''))
    .catch(() => '');

  const [categories, events, posts, products] = await Promise.all([
    fetchAll('categories', 'select=slug,name,description&order=sort_order,slug'),
    fetchAll('events', 'select=*&status=eq.published&order=id'),
    fetchAll('posts', 'select=*,event:events(slug)&status=eq.published&order=id'),
    fetchAll('products', 'select=*&status=eq.published&order=id'),
  ]);

  const snapshot = {
    generatedAt: new Date().toISOString(),
    stamp: typeof stamp === 'string' ? stamp : '',
    categories,
    events: events.map((e) => ({
      slug: e.slug,
      title: e.title,
      summary: e.summary,
      description: paragraphs(e.description),
      start: toJakarta(e.starts_at),
      end: e.ends_at ? toJakarta(e.ends_at) : undefined,
      location: e.location,
      cover: e.cover_url ?? undefined,
      schedule: e.schedule?.length ? e.schedule : undefined,
      organizers: e.organizers?.length ? e.organizers : undefined,
      published: true,
      liveAt: e.live_at ?? undefined,
    })),
    posts: posts.map((p) => ({
      slug: p.slug,
      title: p.title,
      description: paragraphs(p.description),
      author: p.author,
      date: toJakarta(p.published_at),
      category: p.category,
      tags: p.tags ?? [],
      image: p.image_url ?? undefined,
      thumb: p.thumb_url ?? undefined,
      width: p.width ?? undefined,
      height: p.height ?? undefined,
      alt: p.alt ?? undefined,
      download: p.download_url ?? undefined,
      eventSlug: p.event?.slug ?? undefined, // a draft event is not linked
      published: true,
      liveAt: p.live_at ?? undefined,
    })),
    products: products.map((p) => ({
      slug: p.slug,
      name: p.name,
      description: paragraphs(p.description),
      priceIdr: p.price_idr ?? undefined,
      category: p.category,
      availability: p.availability,
      images: p.image_urls ?? [],
      thumbs: p.thumb_urls ?? [],
      contactType: p.contact_type ?? undefined,
      contactValue: p.contact_value ?? undefined,
      featured: !!p.featured,
      date: toJakarta(p.created_at),
    })),
  };

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(OUT, JSON.stringify(snapshot, null, 2));
  console.log(
    `[content] ${snapshot.categories.length} categories, ${snapshot.events.length} events, ` +
      `${snapshot.posts.length} posts, ${snapshot.products.length} products`
  );
} catch (err) {
  bail(`Could not read content from Supabase: ${err.message}`);
}