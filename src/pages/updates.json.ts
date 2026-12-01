// src/pages/updates.json.ts
// The list of recent commits, read by the notification panel.
import type { APIRoute } from 'astro';
import updates from '../data/generated/updates.json';

export const GET: APIRoute = () =>
  new Response(JSON.stringify(updates), { headers: { 'Content-Type': 'application/json' } });