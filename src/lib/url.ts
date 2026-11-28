// src/lib/url.ts
// Builds a URL that respects the site's base path.
// url()               -> /Dekavela/
// url('about/')       -> /Dekavela/about/
// url('/favicon.svg') -> /Dekavela/favicon.svg
// url('https://…')    -> returned unchanged (e.g. images in Supabase Storage)
export function url(path: string = ''): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  const clean = path.replace(/^\/+/, '');
  return clean ? `${base}/${clean}` : `${base}/`;
}