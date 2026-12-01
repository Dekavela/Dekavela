-- db/011_notifications.sql
-- Remember who liked (when signed in) and add the notification feed.

-- ---------- Who liked ----------
alter table public.post_likes
  add column user_id uuid references auth.users (id) on delete set null;  -- null = anonymous
create index post_likes_created_idx on public.post_likes (created_at desc);

-- ---------- Permission: see likes on every post ----------
insert into public.permissions (permission, min_role, description) values
  ('notifications.all', 'admin', 'See likes on every post')
on conflict (permission) do nothing;

-- ---------- Likes now remember the signed-in account ----------
create or replace function public.toggle_like(p_slug text, p_client uuid)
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

  if not exists (select 1 from public.posts where slug = p_slug and status = 'published') then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  v_headers := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  v_ip := nullif(trim(coalesce(
            v_headers ->> 'cf-connecting-ip',
            split_part(v_headers ->> 'x-forwarded-for', ',', 1))), '');

  perform public.hit_rate_limit('client:' || p_client::text, 30);
  if v_ip is not null then
    perform public.hit_rate_limit('ip:' || md5(v_ip), 300);
  end if;

  delete from public.post_likes
   where post_slug = p_slug and client_id = p_client;

  if found then
    v_liked := false;
  else
    -- auth.uid() is the signed-in account, or null for a visitor. The browser cannot choose it.
    insert into public.post_likes (post_slug, client_id, user_id)
    values (p_slug, p_client, auth.uid())
    on conflict do nothing;
    v_liked := true;
  end if;

  select coalesce(max(c.like_count), 0) into v_count
    from public.post_like_counts c where c.post_slug = p_slug;

  return jsonb_build_object('liked', v_liked, 'like_count', v_count);
end;
$$;

-- ---------- The feed ----------
-- Post authors see likes on their own posts. People with notifications.all see every like.
create function public.my_notifications(p_limit integer default 40)
returns table (
  at         timestamptz,
  post_slug  text,
  post_title text,
  thumb_url  text,
  actor_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    return;
  end if;

  return query
  select l.created_at,
         p.slug,
         p.title,
         p.thumb_url::text,
         nullif(pr.display_name, '')
  from public.post_likes l
  join public.posts p on p.slug = l.post_slug
  left join public.profiles pr on pr.id = l.user_id
  where p.status = 'published'
    and (p.created_by = v_me or public.has_permission('notifications.all'))
    and l.user_id is distinct from v_me          -- your own likes are not news to you
  order by l.created_at desc
  limit least(greatest(coalesce(p_limit, 40), 1), 100);
end;
$$;

revoke execute on function public.my_notifications(integer) from public, anon;
grant  execute on function public.my_notifications(integer) to authenticated;