// src/lib/data/products.ts
import { rawProducts } from './source';
import type { RawProduct } from './types';
import { PRODUCT_CATEGORIES, labelOf } from '../product-meta';

export interface DkvProduct extends RawProduct {
  categoryName: string;
}

const byNewest = (a: DkvProduct, b: DkvProduct) => Date.parse(b.date) - Date.parse(a.date);

function build(): DkvProduct[] {
  return rawProducts
    .map((p) => ({ ...p, categoryName: labelOf(PRODUCT_CATEGORIES, p.category) }))
    .sort(byNewest);
}

// Built once per site build, so every page sees the same data and the work is not repeated.
let cache: DkvProduct[] | null = null;
const load = () => (cache ??= build());

export const getAllProducts = () => load();
export const getProductBySlug = (slug: string) => load().find((p) => p.slug === slug);
export const getFeaturedProducts = (limit = 4) => load().filter((p) => p.featured).slice(0, limit);
export const getProductsByCategory = (slug: string) => load().filter((p) => p.category === slug);

/** All product categories with how many published products each has. */
export function getProductCategories() {
  const all = load();
  return PRODUCT_CATEGORIES.map((c) => ({
    slug: c.value,
    name: c.label,
    count: all.filter((p) => p.category === c.value).length,
  }));
}

/** Other products in the same category. */
export function getRelatedProducts(product: DkvProduct, limit = 4): DkvProduct[] {
  return load()
    .filter((p) => p.slug !== product.slug && p.category === product.category)
    .slice(0, limit);
}