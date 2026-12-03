-- db/017_comments.sql
-- Comments on posts and events. Everything goes through functions; the tables are locked.
-- Replies are not supported yet (flat list). The feed in my_notifications is replaced at the end.

insert into public.permissions (permission, min_role, description) values
  ('comments.moderate', 'admin', 'Read and delete any comment, and block people from commenting')
on conflict (permission) do nothing;

-- ---------- Tables ----------
create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  target_kind text        not null,
  target_slug text        not null,
  user_id     uuid        not null references auth.users (id) on delete cascade,
  body        text        not null,
  created_at  timestamptz not null default now(),
  constraint comments_kind_valid  check (target_kind in ('post', 'event')),
  constraint comments_slug_format check (target_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(target_slug) <= 120),
  constraint comments_body_len    check (char_length(body) between 1 and 500)
);
create index comments_target_idx on public.comments (target_kind, target_slug, created_at desc);
create index comments_user_idx   on public.comments (user_id, created_at desc);
create index comments_recent_idx on public.comments (created_at desc);

create table public.comment_blocks (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  blocked_by uuid references auth.users (id) on delete set null,
  at         timestamptz not null default now()
);

alter table public.comments       enable row level security;
alter table public.comment_blocks enable row level security;
revoke all on public.comments, public.comment_blocks from anon, authenticated;
-- Intentionally NO policies: only the functions below touch these tables.

-- ---------- A deleted post or event takes its comments with it ----------
create function public.comments_cleanup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.comments where target_kind = tg_argv[0] and target_slug = old.slug;
  return old;
end;
$$;
revoke execute on function public.comments_cleanup() from public, anon, authenticated;

create trigger posts_comments_cleanup_trg after delete on public.posts
  for each row execute function public.comments_cleanup('post');
create trigger events_comments_cleanup_trg after delete on public.events
  for each row execute function public.comments_cleanup('event');

-- ---------- Is this a real, published post or event? ----------
create function public.comment_target_ok(p_kind text, p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'post'  then exists (select 1 from public.posts  where slug = p_slug and status = 'published')
    when 'event' then exists (select 1 from public.events where slug = p_slug and status = 'published')
    else false
  end;
$$;
revoke execute on function public.comment_target_ok(text, text) from public, anon, authenticated;

-- ---------- Read (public) ----------
create function public.get_comments(
  p_kind   text,
  p_slug   text,
  p_before timestamptz default null,
  p_limit  integer     default 10
)
returns table (
  c_id     uuid,
  c_at     timestamptz,
  c_body   text,
  c_name   text,
  c_avatar text,
  c_mine   boolean,
  c_total  bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if not public.comment_target_ok(p_kind, p_slug) then
    return;
  end if;

  return query
  select c.id,
         c.created_at,
         c.body,
         nullif(pr.display_name, ''),
         pr.avatar_url,
         coalesce(c.user_id = v_me, false),
         (select count(*) from public.comments t where t.target_kind = p_kind and t.target_slug = p_slug)
  from public.comments c
  left join public.profiles pr on pr.id = c.user_id
  where c.target_kind = p_kind
    and c.target_slug = p_slug
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 30);
end;
$$;

revoke execute on function public.get_comments(text, text, timestamptz, integer) from public;
grant  execute on function public.get_comments(text, text, timestamptz, integer) to anon, authenticated;

-- ---------- Write ----------
create function public.add_comment(p_kind text, p_slug text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me     uuid := auth.uid();
  v_body   text;
  v_id     uuid;
  v_at     timestamptz;
  v_name   text;
  v_avatar text;
begin
  if v_me is null then
    raise exception 'not_signed_in' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.comment_blocks b where b.user_id = v_me) then
    raise exception 'blocked' using errcode = 'P0001';
  end if;

  -- Tidy the text: no carriage returns, at most one blank line in a row, no spaces at the ends.
  v_body := trim(regexp_replace(replace(coalesce(p_body, ''), E'\r', ''), E'\n{3,}', E'\n\n', 'g'));
  if char_length(v_body) not between 1 and 500 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if not public.comment_target_ok(p_kind, p_slug) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.comments c
             where c.user_id = v_me and c.created_at > now() - interval '10 seconds') then
    raise exception 'too_fast' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.comments c
             where c.user_id = v_me and c.target_kind = p_kind and c.target_slug = p_slug
               and c.body = v_body and c.created_at > now() - interval '10 minutes') then
    raise exception 'duplicate' using errcode = 'P0001';
  end if;

  perform public.hit_rate_limit('comment:' || v_me::text, 20);

  insert into public.comments (target_kind, target_slug, user_id, body)
  values (p_kind, p_slug, v_me, v_body)
  returning id, created_at into v_id, v_at;

  select nullif(pr.display_name, ''), pr.avatar_url into v_name, v_avatar
    from public.profiles pr where pr.id = v_me;

  return jsonb_build_object('id', v_id, 'at', v_at, 'body', v_body, 'name', v_name, 'avatar', v_avatar, 'mine', true);
end;
$$;

revoke execute on function public.add_comment(text, text, text) from public, anon;
grant  execute on function public.add_comment(text, text, text) to authenticated;

create function public.delete_comment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me  uuid := auth.uid();
  v_row public.comments%rowtype;
begin
  if v_me is null then
    raise exception 'not_signed_in' using errcode = 'P0001';
  end if;

  select * into v_row from public.comments where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  -- Your own comment, or any comment if you may moderate.
  if v_row.user_id <> v_me and not public.has_permission('comments.moderate') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  delete from public.comments where id = p_id;

  -- Deleting someone else's comment is written to the audit log.
  if v_row.user_id <> v_me then
    insert into public.audit_log (actor, action, target_user, details)
    values (
      v_me, 'comment.delete', v_row.user_id,
      jsonb_build_object(
        'kind',  v_row.target_kind,
        'slug',  v_row.target_slug,
        'title', case v_row.target_kind
                   when 'post'  then (select p.title from public.posts  p where p.slug = v_row.target_slug)
                   else              (select e.title from public.events e where e.slug = v_row.target_slug)
                 end
      )
    );
  end if;
end;
$$;

revoke execute on function public.delete_comment(uuid) from public, anon;
grant  execute on function public.delete_comment(uuid) to authenticated;

-- ---------- Moderation ----------
create function public.admin_comments(p_limit integer default 20, p_offset integer default 0)
returns table (
  c_id      uuid,
  c_at      timestamptz,
  c_body    text,
  c_user    uuid,
  c_name    text,
  c_kind    text,
  c_slug    text,
  c_title   text,
  c_blocked boolean,
  c_total   bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('comments.moderate') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  return query
  select c.id,
         c.created_at,
         c.body,
         c.user_id,
         nullif(pr.display_name, ''),
         c.target_kind,
         c.target_slug,
         case c.target_kind when 'post' then p.title else e.title end,
         exists (select 1 from public.comment_blocks b where b.user_id = c.user_id),
         count(*) over ()
  from public.comments c
  left join public.profiles pr on pr.id = c.user_id
  left join public.posts  p on c.target_kind = 'post'  and p.slug = c.target_slug
  left join public.events e on c.target_kind = 'event' and e.slug = c.target_slug
  order by c.created_at desc
  limit  least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke execute on function public.admin_comments(integer, integer) from public, anon;
grant  execute on function public.admin_comments(integer, integer) to authenticated;

create function public.admin_blocked()
returns table (b_user uuid, b_name text, b_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('comments.moderate') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  return query
  select b.user_id, nullif(pr.display_name, ''), b.at
  from public.comment_blocks b
  left join public.profiles pr on pr.id = b.user_id
  order by b.at desc
  limit 100;
end;
$$;

revoke execute on function public.admin_blocked() from public, anon;
grant  execute on function public.admin_blocked() to authenticated;

-- You can never block someone of the same or a higher role, or yourself.
create function public.set_comment_block(p_user uuid, p_block boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me     uuid := auth.uid();
  v_target text;
  v_mine   text;
  v_name   text;
begin
  if v_me is null or not public.has_permission('comments.moderate') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if p_user is null or p_user = v_me then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  select p.role, nullif(p.display_name, '') into v_target, v_name
    from public.profiles p where p.id = p_user;
  if not found then
    raise exception 'user_not_found' using errcode = 'P0001';
  end if;

  select p.role into v_mine from public.profiles p where p.id = v_me;
  if public.role_rank(v_target) >= public.role_rank(v_mine) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  if p_block then
    insert into public.comment_blocks (user_id, blocked_by) values (p_user, v_me)
    on conflict (user_id) do nothing;
  else
    delete from public.comment_blocks where user_id = p_user;
  end if;

  insert into public.audit_log (actor, action, target_user, details)
  values (v_me, 'comment.block', p_user, jsonb_build_object('blocked', p_block, 'name', v_name));
end;
$$;

revoke execute on function public.set_comment_block(uuid, boolean) from public, anon;
grant  execute on function public.set_comment_block(uuid, boolean) to authenticated;

-- ---------- Notification feed v4: adds comments on your own posts and events ----------
drop function public.my_notifications(integer);

create function public.my_notifications(p_limit integer default 40)
returns table (
  n_kind    text,         -- 'like', 'comment', 'signup', 'review' or 'autopub'
  n_at      timestamptz,
  n_slug    text,         -- likes and comments: slug. review/autopub: 'post', 'event' or 'product'
  n_title   text,
  n_thumb   text,
  n_total   bigint,
  n_actors  jsonb,        -- up to 10 newest: [{ "name": ..., "avatar": ... }]
  n_pending boolean,      -- review: still waiting for a decision
  n_sub     text,         -- comments: 'post' or 'event'
  n_extra   text          -- comments: the newest comment, shortened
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
         false,
         null::text,
         null::text
  from ranked r
  left join public.profiles pr on pr.id = r.user_id
  group by r.post_slug, r.title, r.thumb_url, r.latest, r.cnt
  order by r.latest desc
  limit least(greatest(coalesce(p_limit, 40), 1), 100);

  -- Comments on your own posts and events, grouped per item (one entry per person).
  return query
  with per_user as (
    select distinct on (c.target_kind, c.target_slug, c.user_id)
           c.target_kind, c.target_slug, c.user_id, c.created_at, c.body
    from public.comments c
    where c.user_id <> v_me
      and c.created_at > now() - interval '30 days'
    order by c.target_kind, c.target_slug, c.user_id, c.created_at desc
  ),
  mine as (
    select u.target_kind, u.target_slug, u.user_id, u.created_at, u.body,
           case u.target_kind when 'post' then p.title else e.title end            as title,
           case u.target_kind when 'post' then p.thumb_url::text else e.cover_url::text end as thumb
    from per_user u
    left join public.posts  p on u.target_kind = 'post'  and p.slug = u.target_slug
                              and p.status = 'published' and p.created_by = v_me
    left join public.events e on u.target_kind = 'event' and e.slug = u.target_slug
                              and e.status = 'published' and e.created_by = v_me
    where (u.target_kind = 'post' and p.id is not null)
       or (u.target_kind = 'event' and e.id is not null)
  ),
  ranked as (
    select m.*,
           row_number() over (partition by m.target_kind, m.target_slug order by m.created_at desc) as rn,
           count(*)     over (partition by m.target_kind, m.target_slug)                            as cnt,
           max(m.created_at) over (partition by m.target_kind, m.target_slug)                       as latest
    from mine m
  )
  select 'comment'::text,
         r.latest,
         r.target_slug,
         r.title,
         r.thumb,
         r.cnt,
         jsonb_agg(
           jsonb_build_object('name', nullif(pr.display_name, ''), 'avatar', pr.avatar_url)
           order by r.created_at desc
         ) filter (where r.rn <= 10),
         false,
         r.target_kind,
         (array_agg(left(r.body, 120) order by r.created_at desc))[1]
  from ranked r
  left join public.profiles pr on pr.id = r.user_id
  group by r.target_kind, r.target_slug, r.title, r.thumb, r.latest, r.cnt
  order by r.latest desc
  limit 20;

  -- New registrations: only for people who may view accounts.
  return query
  select 'signup'::text,
         pr.created_at,
         null::text,
         null::text,
         null::text,
         1::bigint,
         jsonb_build_array(jsonb_build_object('name', nullif(pr.display_name, ''), 'avatar', pr.avatar_url)),
         false,
         null::text,
         null::text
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
         coalesce(coalesce(p.status, e.status, d.status) = 'pending', false),
         null::text,
         null::text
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