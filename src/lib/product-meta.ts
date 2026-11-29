// src/lib/product-meta.ts
// Labels and price formatting used by the public marketplace pages.
// The values must match the checks in db/008_products_stats.sql.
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

export const labelOf = (list: readonly { value: string; label: string }[], value: string) =>
  list.find((i) => i.value === value)?.label ?? value;

export const formatPrice = (n: number | null | undefined) =>
  n === null || n === undefined
    ? 'Ask for price'
    : n === 0
      ? 'Free'
      : `Rp ${new Intl.NumberFormat('id-ID').format(n)}`;