// src/lib/data/source.ts
// The ONE place that knows where content comes from: the snapshot written by
// scripts/fetch-content.mjs. Nothing else in the site reads it directly.
import snapshot from '../../data/generated/content.json';
import type { Category, ContentSnapshot } from './types';

const content = snapshot as unknown as ContentSnapshot;

export const rawEvents = content.events;
export const rawPosts = content.posts;
export const rawProducts = content.products ?? []; // older snapshots have no products
export const categories: Category[] = content.categories;
export const contentStamp = content.stamp ?? '';
export const rawOrganization = content.organization ?? null;