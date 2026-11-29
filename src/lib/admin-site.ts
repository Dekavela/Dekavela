// src/lib/admin-site.ts
import { supabase } from './supabase/client';
import { GITHUB_REPO } from './config';

export interface DeployRun {
  id: number;
  status: string; // queued | in_progress | completed
  conclusion: string | null; // success | failure | cancelled | …
  updatedAt: string;
}

/** Asks the Edge Function to start a rebuild. Throws an Error whose message is a short code. */
export async function requestRebuild(): Promise<void> {
  if (!supabase) throw new Error('not_configured');
  const { error } = await supabase.functions.invoke('publish-site', { method: 'POST' });
  if (!error) return;

  let code = 'failed';
  const res = (error as { context?: Response }).context;
  if (res && typeof res.json === 'function') {
    try {
      const body = await res.json();
      if (typeof body?.error === 'string') code = body.error;
    } catch {
      /* keep the generic code */
    }
  }
  throw new Error(code);
}

/** The newest deploy run, read from GitHub's public API. Returns null if it cannot be read. */
export async function fetchLatestRun(): Promise<DeployRun | null> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/deploy.yml/runs?per_page=1&branch=main`,
      { headers: { Accept: 'application/vnd.github+json' } }
    );
    if (!res.ok) return null;
    const run = (await res.json())?.workflow_runs?.[0];
    if (!run) return null;
    return { id: run.id, status: run.status, conclusion: run.conclusion, updatedAt: run.updated_at };
  } catch {
    return null;
  }
}

export function publishError(err: unknown): string {
  switch ((err as Error)?.message) {
    case 'not_allowed':
      return 'You do not have permission to publish the site.';
    case 'cooldown':
      return 'A rebuild was started a moment ago. Please wait a minute and try again.';
    case 'rate_limited':
      return 'Too many rebuild requests this hour. Please try again later.';
    case 'unauthorized':
      return 'Please sign in again.';
    case 'github_failed':
      return 'Could not start the build. The GitHub access token may have expired. Ask the site owner to renew it.';
    case 'not_configured':
      return 'Publishing is not set up yet.';
    default:
      return 'Something went wrong. Please try again.';
  }
}