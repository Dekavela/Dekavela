// src/lib/data/posts.ts
import { rawPosts, rawEvents, categories } from './source';
import type { RawPost } from './types';
import { slugify } from '../text';

export interface Tag {
  slug: string;
  label: string;
}

export interface DkvPost extends RawPost {
  categoryName: string;
  year: number;
  tagList: Tag[];
}

// Slugs that would clash with gallery/category/, gallery/tag/ and gallery/page/.
const RESERVED = ['page', 'category', 'tag'];

function validate() {
  const categorySlugs = new Set(categories.map((c) => c.slug));
  const eventSlugs = new Set(rawEvents.map((e) => e.slug));
  const seen = new Set<string>();

  for (const p of rawPosts) {
    if (seen.has(p.slug)) throw new Error(`[posts] Duplicate slug: "${p.slug}"`);
    seen.add(p.slug);
    if (RESERVED.includes(p.slug))
      throw new Error(`[posts] "${p.slug}" is a reserved slug. Pick another.`);
    if (!categorySlugs.has(p.category))
      throw new Error(`[posts] "${p.slug}" uses unknown category "${p.category}". Add it to src/data/categories.ts`);
    if (p.eventSlug && !eventSlugs.has(p.eventSlug))
      throw new Error(`[posts] "${p.slug}" links to unknown event "${p.eventSlug}"`);
  }
}
validate();

function build(): DkvPost[] {
  return rawPosts
    .filter((p) => p.published)
    .map((p) => ({
      ...p,
      categoryName: categories.find((c) => c.slug === p.category)!.name,
      year: Number(p.date.slice(0, 4)),
      tagList: p.tags.map((t) => ({ slug: slugify(t), label: t })),
    }))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

// Built once per site build, so every page sees the same data and the work is not repeated.
let cache: DkvPost[] | null = null;
const load = () => (cache ??= build());
export const getAllPosts = () => load();
export const getRecentPosts = (limit = 4) => load().slice(0, limit);
export const getPostBySlug = (slug: string) => load().find((p) => p.slug === slug);
export const getPostsByCategory = (slug: string) => load().filter((p) => p.category === slug);
export const getPostsByEvent = (eventSlug: string) => load().filter((p) => p.eventSlug === eventSlug);
export const getPostsByTag = (tagSlug: string) =>
  load().filter((p) => p.tagList.some((t) => t.slug === tagSlug));

/** All categories with how many published posts each has. */
export function getCategories() {
  const posts = load();
  return categories.map((c) => ({
    ...c,
    count: posts.filter((p) => p.category === c.slug).length,
  }));
}

/** All tags with counts, most used first. */
export function getTags() {
  const map = new Map<string, { slug: string; label: string; count: number }>();
  for (const p of load()) {
    for (const t of p.tagList) {
      const existing = map.get(t.slug);
      if (existing) existing.count += 1;
      else map.set(t.slug, { ...t, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** Posts sharing an event, category or tags with the given post. */
export function getRelatedPosts(post: DkvPost, limit = 4): DkvPost[] {
  const tagSet = new Set(post.tagList.map((t) => t.slug));
  return load()
    .filter((p) => p.slug !== post.slug)
    .map((p) => {
      let score = 0;
      if (post.eventSlug && p.eventSlug === post.eventSlug) score += 3;
      if (p.category === post.category) score += 2;
      score += p.tagList.filter((t) => tagSet.has(t.slug)).length;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || new Date(b.p.date).getTime() - new Date(a.p.date).getTime())
    .slice(0, limit)
    .map((x) => x.p);
}