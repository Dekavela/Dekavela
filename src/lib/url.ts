// src/lib/url.ts
// Builds a URL that respects the site's base path.
// url()            -> /Dekavela/
// url('about/')    -> /Dekavela/about/
// url('/favicon.svg') -> /Dekavela/favicon.svg
export function url(path: string = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  const clean = path.replace(/^\/+/, '');
  return clean ? `${base}/${clean}` : `${base}/`;
}