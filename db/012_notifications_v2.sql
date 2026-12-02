-- db/012_notifications_v2.sql
-- 1) Remember when an event or post FIRST went live (for "New post / New event" notices).
-- 2) Grouped notification feed: likes per post (with names and photos) and new registrations.

-- ---------- When did it go live? ----------
alter table public.events add column live_at timestamptz;
alter table public.posts  add column live_at timestamptz;

-- Existing published rows: use their creation time, so old content does not look brand new.
-- (Done BEFORE the triggers exist, otherwise they would stamp "now".)
update public.events set live_at = created_at where status = 'published';
update public.posts  set live_at = created_at where status = 'published';

-- The browser cannot choose this value. The first publish time is final.
create function public.set_live_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.live_at is not null then
    new.live_at := old.live_at;
  elsif new.status = 'published' then
    new.live_at := now();
  else
    new.live_at := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.set_live_at() from public, anon, authenticated;

create trigger events_live_at_trg before insert or update on public.events
  for each row execute function public.set_live_at();
create trigger posts_live_at_trg before insert or update on public.posts
  for each row execute function public.set_live_at();

-- ---------- The feed (replaces the version from 011) ----------
drop function public.my_notifications(integer);

create function public.my_notifications(p_limit integer default 40)
returns table (
  n_kind   text,         -- 'like' or 'signup'
  n_at     timestamptz,  -- newest activity in this group
  n_slug   text,
  n_title  text,
  n_thumb  text,
  n_total  bigint,       -- how many likes in total (anonymous ones included)
  n_actors jsonb         -- up to 10 newest: [{ "name": ..., "avatar": ... }]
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

  -- Likes, grouped per post. Authors see their own posts. notifications.all sees every post.
  return query
  with visible as (
    select l.post_slug, l.created_at, l.user_id, p.title, p.thumb_url
    from public.post_likes l
    join public.posts p on p.slug = l.post_slug
    where p.status = 'published'
      and (p.created_by = v_me or (select public.has_permission('notifications.all')))
      and l.user_id is distinct from v_me
  ),
  ranked as (
    select v.*,
           row_number() over (partition by v.post_slug order by v.created_at desc) as rn,
           count(*)     over (partition by v.post_slug)                            as cnt,
           max(v.created_at) over (partition by v.post_slug)                       as latest
    from visible v
  )
  select 'like'::text,
         r.latest,
         r.post_slug,
         r.title,
         r.thumb_url::text,
         r.cnt,
         jsonb_agg(
           jsonb_build_object('name', nullif(pr.display_name, ''), 'avatar', pr.avatar_url)
           order by r.created_at desc
         ) filter (where r.rn <= 10)
  from ranked r
  left join public.profiles pr on pr.id = r.user_id
  group by r.post_slug, r.title, r.thumb_url, r.latest, r.cnt
  order by r.latest desc
  limit least(greatest(coalesce(p_limit, 40), 1), 100);

  -- New registrations: only for people who may view accounts.
  return query
  select 'signup'::text,
         pr.created_at,
         null::text,
         null::text,
         null::text,
         1::bigint,
         jsonb_build_array(jsonb_build_object('name', nullif(pr.display_name, ''), 'avatar', pr.avatar_url))
  from public.profiles pr
  where pr.id <> v_me
    and (select public.has_permission('users.view'))
  order by pr.created_at desc
  limit 15;
end;
$$;

revoke execute on function public.my_notifications(integer) from public, anon;
grant  execute on function public.my_notifications(integer) to authenticated;