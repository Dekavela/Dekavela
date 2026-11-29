// supabase/functions/publish-site/index.ts
// Runs inside Supabase (Deno), not in the browser.
// 1) Asks the database whether the caller may publish (permission + cooldown + rate limit).
// 2) Only then tells GitHub to run the deploy workflow.
// The GitHub token is a Supabase secret named GITHUB_TOKEN. It is never sent to the browser.

const ALLOWED_ORIGINS = ['https://dekavela.github.io', 'http://localhost:4321'];

function corsHeaders(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req.headers.get('origin'));
  const reply = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const auth = req.headers.get('Authorization');
  const apikey = req.headers.get('apikey');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const githubToken = Deno.env.get('GITHUB_TOKEN');
  const repo = Deno.env.get('GITHUB_REPO') ?? 'Dekavela/Dekavela';

  if (!auth || !apikey || !supabaseUrl) return reply(401, { error: 'unauthorized' });
  if (!githubToken) return reply(500, { error: 'not_configured' });

  // 1. The database decides. The caller's own login token is forwarded, so the database
  //    sees who is asking. A visitor, a plain member or a bad token is refused here.
  const check = await fetch(`${supabaseUrl}/rest/v1/rpc/request_site_build`, {
    method: 'POST',
    headers: { apikey, Authorization: auth, 'Content-Type': 'application/json' },
    body: '{}',
  });

  if (!check.ok) {
    const text = await check.text();
    if (text.includes('cooldown')) return reply(429, { error: 'cooldown' });
    if (text.includes('rate_limited')) return reply(429, { error: 'rate_limited' });
    if (text.includes('not_allowed') || text.includes('permission denied')) {
      return reply(403, { error: 'not_allowed' });
    }
    if (check.status === 401) return reply(401, { error: 'unauthorized' });
    console.error('request_site_build failed', check.status, text);
    return reply(500, { error: 'check_failed' });
  }

  // 2. Start the deploy workflow.
  const gh = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/deploy.yml/dispatches`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${githubToken}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'dekavela-publish-site',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ref: 'main' }),
    }
  );

  if (gh.status !== 204) {
    // Details go to the function's log (visible to you in Supabase), never to the browser.
    console.error('GitHub dispatch failed', gh.status, await gh.text());
    return reply(502, { error: 'github_failed' });
  }

  return reply(200, { ok: true });
});