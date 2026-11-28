// src/lib/paginate.ts
export const pageCount = (total: number, size: number) =>
  Math.max(1, Math.ceil(total / size));

export function paginate<T>(list: T[], page: number, size: number) {
  const totalPages = pageCount(list.length, size);
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * size;
  return {
    items: list.slice(start, start + size),
    page: current,
    totalPages,
    total: list.length,
  };
}