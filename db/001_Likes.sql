-- db/001_likes.sql
-- Anonymous likes. Safe design: tables are locked; browsers only call the two functions at the bottom.

-- ---------- Tables ----------
create table public.post_likes (
  post_slug  text        not null,
  client_id  uuid        not null,
  created_at timestamptz not null default now(),
  primary key (post_slug, client_id),              -- one like per post per browser
  constraint post_likes_slug_format
    check (post_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(post_slug) <= 120)
);
create index post_likes_client_idx on public.post_likes (client_id);

-- Cached counts, so reading a count never means counting rows.
create table public.post_like_counts (
  post_slug  text primary key,
  like_count integer not null default 0 check (like_count >= 0)
);

-- Counters for rate limiting (hourly windows). Cleaned up automatically.
create table public.rate_limits (
  bucket       text        not null,
  window_start timestamptz not null,
  hits         integer     not null default 0,
  primary key (bucket, window_start)
);
create index rate_limits_window_idx on public.rate_limits (window_start);

-- ---------- Lock the tables ----------
alter table public.post_likes       enable row level security;
alter table public.post_like_counts enable row level security;
alter table public.rate_limits      enable row level security;
-- Intentionally NO policies: with RLS on and no policies, nobody can touch these tables directly.
revoke all on public.post_likes, public.post_like_counts, public.rate_limits
  from anon, authenticated;

-- ---------- Keep the cached count in sync ----------
create function public.post_likes_sync_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.post_like_counts (post_slug, like_count)
    values (new.post_slug, 1)
    on conflict (post_slug)
    do update set like_count = public.post_like_counts.like_count + 1;
  elsif tg_op = 'DELETE' then
    update public.post_like_counts
       set like_count = greatest(like_count - 1, 0)
     where post_slug = old.post_slug;
  end if;
  return null;
end;
$$;

create trigger post_likes_count_trg
after insert or delete on public.post_likes
for each row execute function public.post_likes_sync_count();

revoke execute on function public.post_likes_sync_count() from public, anon, authenticated;

-- ---------- Rate limiting ----------
create function public.hit_rate_limit(p_bucket text, p_max integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hits integer;
begin
  insert into public.rate_limits (bucket, window_start, hits)
  values (p_bucket, date_trunc('hour', now()), 1)
  on conflict (bucket, window_start)
  do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;

  if v_hits > p_max then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  -- Occasionally delete old windows so the table stays tiny.
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
end;
$$;

revoke execute on function public.hit_rate_limit(text, integer) from public, anon, authenticated;

-- ---------- Public functions (the ONLY things the browser can call) ----------
create function public.get_like_state(p_slug text, p_client uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'like_count', coalesce(
      (select c.like_count from public.post_like_counts c where c.post_slug = p_slug), 0),
    'liked', exists (
      select 1 from public.post_likes l
       where l.post_slug = p_slug and l.client_id = p_client)
  );
$$;

create function public.toggle_like(p_slug text, p_client uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_headers json;
  v_ip      text;
  v_liked   boolean;
  v_count   integer;
begin
  if p_slug is null or p_client is null
     or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or char_length(p_slug) > 120 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  -- Who is calling? (Header is set by Supabase's gateway; empty when run from the SQL editor.)
  v_headers := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  v_ip := nullif(trim(coalesce(
            v_headers ->> 'cf-connecting-ip',
            split_part(v_headers ->> 'x-forwarded-for', ',', 1))), '');

  -- Limit 1: per browser. Limit 2: per network (school Wi-Fi shares one address, so this is generous).
  perform public.hit_rate_limit('client:' || p_client::text, 30);
  if v_ip is not null then
    perform public.hit_rate_limit('ip:' || md5(v_ip), 300);
  end if;

  delete from public.post_likes
   where post_slug = p_slug and client_id = p_client;

  if found then
    v_liked := false;
  else
    insert into public.post_likes (post_slug, client_id)
    values (p_slug, p_client)
    on conflict do nothing;
    v_liked := true;
  end if;

  select coalesce(max(c.like_count), 0) into v_count
    from public.post_like_counts c where c.post_slug = p_slug;

  return jsonb_build_object('liked', v_liked, 'like_count', v_count);
end;
$$;

revoke execute on function public.get_like_state(text, uuid) from public;
revoke execute on function public.toggle_like(text, uuid)    from public;
grant  execute on function public.get_like_state(text, uuid) to anon, authenticated;
grant  execute on function public.toggle_like(text, uuid)    to anon, authenticated;