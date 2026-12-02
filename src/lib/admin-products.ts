// src/lib/admin-products.ts
// Everything the products screens ask of Supabase. The database re-checks each action.
import { supabase } from './supabase/client';
import { contentError } from './admin-posts';
import { makeUuid } from './likes';

// These lists must match the checks in db/008_products_stats.sql.
export const PRODUCT_CATEGORIES = [
  { value: 'merchandise', label: 'Merchandise' },
  { value: 'stickers', label: 'Stickers' },
  { value: 'apparel', label: 'Apparel' },
  { value: 'services', label: 'Creative services' },
  { value: 'other', label: 'Other' },
] as const;

export const AVAILABILITY = [
  { value: 'available', label: 'Available' },
  { value: 'preorder', label: 'Pre-order' },
  { value: 'sold_out', label: 'Sold out' },
] as const;

export const CONTACT_TYPES = [
  { value: '', label: 'Use the site default' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'email', label: 'Email' },
  { value: 'link', label: 'Other link' },
] as const;

export type ContactType = 'whatsapp' | 'instagram' | 'email' | 'link';

export interface ProductRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_idr: number | null;
  category: string;
  availability: string;
  image_urls: string[];
  thumb_urls: string[];
  contact_type: ContactType | null;
  contact_value: string | null;
  featured: boolean;
  status: 'draft' | 'pending' | 'scheduled' | 'published';
  auto_publish_at: string | null;
  scheduled_at: string | null;
  review_note: string | null;
  updated_at: string;
}

export type ProductSummary = Pick<
  ProductRow,
  'id' | 'slug' | 'name' | 'category' | 'availability' | 'price_idr' | 'status' | 'thumb_urls' | 'updated_at'
>;

export type ProductInput = Omit<
  ProductRow,
  'id' | 'slug' | 'updated_at' | 'auto_publish_at' | 'review_note' | 'scheduled_at'
> & {
  review_note?: string | null;
  scheduled_at?: string | null;
};

function db() {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

export const formatPrice = (n: number | null) =>
  n === null ? 'Ask for price' : n === 0 ? 'Free' : `Rp ${new Intl.NumberFormat('id-ID').format(n)}`;

export const labelOf = (list: readonly { value: string; label: string }[], value: string) =>
  list.find((i) => i.value === value)?.label ?? value;

// ---------- Reading ----------
export async function listProducts(opts: {
  status: '' | 'draft' | 'published';
  search: string;
  offset: number;
  limit: number;
}): Promise<{ rows: ProductSummary[]; total: number }> {
  let q = db()
    .from('products')
    .select('id, slug, name, category, availability, price_idr, status, thumb_urls, updated_at', { count: 'exact' });
  if (opts.status) q = q.eq('status', opts.status);
  if (opts.search) q = q.ilike('name', `%${opts.search.replace(/[\\%_]/g, '\\$&')}%`);
  const { data, error, count } = await q
    .order('updated_at', { ascending: false })
    .range(opts.offset, opts.offset + opts.limit - 1);
  if (error) throw error;
  return { rows: (data ?? []) as ProductSummary[], total: count ?? 0 };
}

export async function getProduct(id: string): Promise<ProductRow | null> {
  const { data, error } = await db().from('products').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as ProductRow | null;
}

// ---------- Writing ----------
export async function createProduct(row: ProductInput & { id: string; slug: string }): Promise<ProductRow> {
  const { data, error } = await db().from('products').insert(row).select('*').single();
  if (error) throw error;
  return data as ProductRow;
}

export async function updateProduct(id: string, row: ProductInput): Promise<ProductRow> {
  const { data, error } = await db().from('products').update(row).eq('id', id).select('*');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not_saved');
  return data[0] as ProductRow;
}

export async function deleteProduct(id: string): Promise<void> {
  const { data, error } = await db().from('products').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not_saved');
}

export async function uploadProductFile(
  productId: string,
  label: 'display' | 'thumb',
  blob: Blob,
  ext: string
): Promise<{ path: string; url: string }> {
  // The random part keeps several images uploaded in the same moment from colliding.
  const path = `products/${productId}/${Date.now()}-${makeUuid().slice(0, 8)}-${label}.${ext}`;
  const { error } = await db()
    .storage.from('content')
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw error;
  return { path, url: db().storage.from('content').getPublicUrl(path).data.publicUrl };
}

// ---------- Contact details ----------
/** Cleans what was typed into the exact form the database accepts. */
export function normalizeContact(type: ContactType, raw: string): { value: string } | { error: string } {
  const v = raw.trim();
  switch (type) {
    case 'whatsapp': {
      let digits = v.replace(/[\s\-().+]/g, '');
      if (/^0\d+$/.test(digits)) digits = '62' + digits.slice(1); // 0812… -> 62812…
      if (!/^[1-9][0-9]{7,14}$/.test(digits))
        return { error: 'Enter the WhatsApp number with its country code, for example 6281234567890.' };
      return { value: digits };
    }
    case 'instagram': {
      const handle = v.replace(/^@/, '');
      if (!/^[A-Za-z0-9._]{1,30}$/.test(handle))
        return { error: 'Enter just the Instagram username, for example dekavela.' };
      return { value: handle };
    }
    case 'email':
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || v.length > 120)
        return { error: 'Enter a valid email address.' };
      return { value: v };
    case 'link':
      if (!/^https:\/\/\S+$/.test(v) || v.length > 300)
        return { error: 'The link must start with https:// and contain no spaces.' };
      return { value: v };
  }
}

export function productError(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  const msg = e?.message ?? '';
  if (e?.code === '23505') return 'That web address is already used by another product. Change the slug.';
  if (e?.code === '23514') {
    if (msg.includes('products_slug_format'))
      return 'That web address is not allowed. Use lowercase letters, numbers and hyphens, and not "page" or "category".';
    if (msg.includes('products_contact')) return 'The contact details are not valid for the chosen contact method.';
    if (msg.includes('products_price')) return 'The price must be a whole number of rupiah.';
    if (msg.includes('products_images')) return 'A product can have at most 5 images.';
  }
  return contentError(err);
}