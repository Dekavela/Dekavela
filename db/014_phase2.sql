-- db/014_phase2.sql
-- 1) Notification feed v3: review notices for admins
-- 2) content_list: one list across posts, events and products
-- 3) Media library: permission + file list

insert into public.permissions (permission, min_role, description) values
  ('media.manage', 'admin', 'Browse and clean up the media library')
on conflict (permission) do nothing;

-- ---------- Notification feed v3 ----------
drop function public.my_notifications(integer);

create function public.my_notifications(p_limit integer default 40)
returns table (
  n_kind    text,         -- 'like', 'signup', 'review' or 'autopub'
  n_at      timestamptz,
  n_slug    text,         -- likes: post slug. review/autopub: 'post', 'event' or 'product'
  n_title   text,
  n_thumb   text,
  n_total   bigint,
  n_actors  jsonb,        -- up to 10 newest: [{ "name": ..., "avatar": ... }]
  n_pending boolean       -- review: still waiting for a decision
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
         ) filter (where r.rn <= 10),
         false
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
         jsonb_build_array(jsonb_build_object('name', nullif(pr.display_name, ''), 'avatar', pr.avatar_url)),
         false
  from public.profiles pr
  where pr.id <> v_me
    and (select public.has_permission('users.view'))
  order by pr.created_at desc
  limit 15;

  -- Review notices (from the audit log), only for people who may publish that kind of item.
  return query
  select case when a.details ->> 'to' = 'pending' then 'review' else 'autopub' end,
         a.at,
         a.details ->> 'kind',
         coalesce(a.details ->> 'title', ''),
         coalesce(p.thumb_url::text, e.cover_url::text, d.thumb_urls[1]::text),
         1::bigint,
         jsonb_build_array(jsonb_build_object('name', nullif(pr.display_name, ''), 'avatar', pr.avatar_url)),
         coalesce(coalesce(p.status, e.status, d.status) = 'pending', false)
  from public.audit_log a
  left join public.profiles pr on pr.id = a.actor
  left join public.posts    p on a.details ->> 'kind' = 'post'    and p.id = (a.details ->> 'id')::uuid
  left join public.events   e on a.details ->> 'kind' = 'event'   and e.id = (a.details ->> 'id')::uuid
  left join public.products d on a.details ->> 'kind' = 'product' and d.id = (a.details ->> 'id')::uuid
  where a.action = 'content.status'
    and a.at > now() - interval '14 days'
    and (
      (a.details ->> 'to' = 'pending' and a.actor is distinct from v_me)
      or (a.details ->> 'to' = 'published' and a.details ->> 'by' = 'system')
    )
    and (select public.has_permission(
          case a.details ->> 'kind'
            when 'post'  then 'posts.publish'
            when 'event' then 'events.publish'
            else 'products.publish'
          end))
  order by a.at desc
  limit 20;
end;
$$;

revoke execute on function public.my_notifications(integer) from public, anon;
grant  execute on function public.my_notifications(integer) to authenticated;

-- ---------- One list across all content ----------
-- Runs as the caller (not security definer), so Row Level Security decides which rows they see.
create function public.content_list(
  p_kind   text    default null,
  p_status text    default null,
  p_mine   boolean default false,
  p_search text    default null,
  p_limit  integer default 20,
  p_offset integer default 0
)
returns table (
  kind       text,
  id         uuid,
  slug       text,
  title      text,
  status     text,
  updated_at timestamptz,
  created_by uuid,
  total      bigint
)
language sql
stable
set search_path = ''
as $$
  with all_rows as (
    select 'post'::text as kind, p.id, p.slug, p.title, p.status, p.updated_at, p.created_by from public.posts p
    union all
    select 'event', e.id, e.slug, e.title, e.status, e.updated_at, e.created_by from public.events e
    union all
    select 'product', d.id, d.slug, d.name, d.status, d.updated_at, d.created_by from public.products d
  )
  select a.kind, a.id, a.slug, a.title, a.status, a.updated_at, a.created_by, count(*) over ()
  from all_rows a
  where (p_kind   is null or a.kind   = p_kind)
    and (p_status is null or a.status = p_status)
    and (not p_mine or a.created_by = (select auth.uid()))
    and (nullif(trim(coalesce(p_search, '')), '') is null
         or position(lower(trim(p_search)) in lower(a.title)) > 0)
  order by a.updated_at desc
  limit  least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke execute on function public.content_list(text, text, boolean, text, integer, integer) from public, anon;
grant  execute on function public.content_list(text, text, boolean, text, integer, integer) to authenticated;

-- ---------- Media library ----------
-- Lists every file in the "content" bucket and says what (if anything) still uses it.
create function public.media_list(
  p_filter text    default 'all',      -- 'all' or 'unused'
  p_limit  integer default 24,
  p_offset integer default 0
)
returns table (
  m_name    text,
  m_size    bigint,
  m_mime    text,
  m_created timestamptz,
  m_used    text,                      -- null = nothing uses this file
  m_total   bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('media.manage') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  return query
  with files as (
    select o.name::text                                   as fname,
           coalesce((o.metadata ->> 'size')::bigint, 0)    as fsize,
           o.metadata ->> 'mimetype'                       as fmime,
           o.created_at                                    as fcreated,
           '/public/content/' || o.name                    as sfx
    from storage.objects o
    where o.bucket_id = 'content'
      and o.name !~ '(^|/)\.emptyFolderPlaceholder$'
  ),
  found as (
    select f.*,
           coalesce(
             (select 'Post: ' || p.title from public.posts p
               where right(coalesce(p.image_url::text, ''),    length(f.sfx)) = f.sfx
                  or right(coalesce(p.thumb_url::text, ''),    length(f.sfx)) = f.sfx
                  or right(coalesce(p.download_url::text, ''), length(f.sfx)) = f.sfx
               limit 1),
             (select 'Event: ' || e.title from public.events e
               where right(coalesce(e.cover_url::text, ''), length(f.sfx)) = f.sfx
               limit 1),
             (select 'Product: ' || d.name from public.products d
               where exists (
                 select 1 from unnest(d.image_urls::text[] || d.thumb_urls::text[]) u
                  where right(u, length(f.sfx)) = f.sfx)
               limit 1)
           ) as usage
    from files f
  )
  select x.fname, x.fsize, x.fmime, x.fcreated, x.usage, count(*) over ()
  from found x
  where p_filter <> 'unused' or x.usage is null
  order by x.fcreated desc
  limit  least(greatest(coalesce(p_limit, 24), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke execute on function public.media_list(text, integer, integer) from public, anon;
grant  execute on function public.media_list(text, integer, integer) to authenticated;