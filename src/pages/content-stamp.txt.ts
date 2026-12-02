// src/pages/content-stamp.txt.ts
// The fingerprint of the content this build was made from. The 15-minute check in
// .github/workflows/deploy.yml compares it with the database to decide whether to rebuild.
import type { APIRoute } from 'astro';
import { contentStamp } from '../lib/data/source';

export const GET: APIRoute = () =>
  new Response(contentStamp, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });