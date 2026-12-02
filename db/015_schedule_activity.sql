-- db/015_schedule_activity.sql
-- 1) Scheduled publishing  2) Activity log feed  3) A stamp that says whether published content changed

-- ---------- Scheduling ----------
alter table public.events   add column scheduled_at timestamptz;
alter table public.posts    add column scheduled_at timestamptz;
alter table public.products add column scheduled_at timestamptz;

alter table public.events   drop constraint events_status_valid;
alter table public.events   add  constraint events_status_valid
  check (status in ('draft', 'pending', 'scheduled', 'published'));
alter table public.posts    drop constraint posts_status_valid;
alter table public.posts    add  constraint posts_status_valid
  check (status in ('draft', 'pending', 'scheduled', 'published'));
alter table public.products drop constraint products_status_valid;
alter table public.products add  constraint products_status_valid
  check (status in ('draft', 'pending', 'scheduled', 'published'));

alter table public.events   add constraint events_scheduled_has_time
  check (status <> 'scheduled' or scheduled_at is not null);
alter table public.posts    add constraint posts_scheduled_has_time
  check (status <> 'scheduled' or scheduled_at is not null);
alter table public.products add constraint products_scheduled_has_time
  check (status <> 'scheduled' or scheduled_at is not null);

create index events_scheduled_idx   on public.events   (scheduled_at) where status = 'scheduled';
create index posts_scheduled_idx    on public.posts    (scheduled_at) where status = 'scheduled';
create index products_scheduled_idx on public.products (scheduled_at) where status = 'scheduled';

-- ---------- The browser cannot choose the timers (replaces the version from 013) ----------
create or replace function public.review_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_minutes integer := public.review_minutes(tg_table_name);
begin
  if new.status = 'pending' then
    if tg_op = 'INSERT' or old.status is distinct from 'pending' then
      new.submitted_at := now();
      new.auto_publish_at := case when v_minutes > 0 then now() + make_interval(mins => v_minutes) end;
    else
      new.submitted_at := old.submitted_at;         -- editing a waiting item does not restart the timer
      new.auto_publish_at := old.auto_publish_at;
    end if;
  else
    new.submitted_at := null;
    new.auto_publish_at := null;
  end if;

  if new.status = 'scheduled' then
    if new.scheduled_at is null then
      raise exception 'bad_publish_time' using errcode = 'P0001';
    end if;
    -- A new or changed time must be in the future (a minute of slack for clock differences).
    if (tg_op = 'INSERT' or old.status is distinct from 'scheduled'
        or new.scheduled_at is distinct from old.scheduled_at)
       and new.scheduled_at < now() - interval '1 minute' then
      raise exception 'bad_publish_time' using errcode = 'P0001';
    end if;
  else
    new.scheduled_at := null;
  end if;

  if new.status <> 'draft' then
    new.review_note := null;                         -- a "sent back" note only lives on drafts
  end if;
  return new;
end;
$$;

-- ---------- Who may change status (replaces the version from 013) ----------
-- New: moving the go-live time of a scheduled item counts as a publishing decision.
create or replace function public.guard_publish()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new; -- SQL editor and the automatic job. Website visitors always have a uid or cannot write at all.
  end if;

  if tg_op = 'INSERT' then
    if new.status in ('draft', 'pending') then
      return new;
    end if;
  elsif new.status is not distinct from old.status then
    if new.status = 'scheduled'
       and new.scheduled_at is distinct from old.scheduled_at
       and not public.has_permission(tg_argv[0]) then
      raise exception 'not_allowed' using errcode = 'P0001';
    end if;
    return new;
  elsif (old.status = 'draft' and new.status = 'pending')
     or (old.status = 'pending' and new.status = 'draft') then
    return new;
  end if;

  if not public.has_permission(tg_argv[0]) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ---------- The automatic publisher: review timer AND schedule ----------
create or replace function public.auto_publish_due()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer := 0;
  v_rows  integer;
begin
  update public.posts set status = 'published'
   where (status = 'pending' and auto_publish_at is not null and auto_publish_at <= now())
      or (status = 'scheduled' and scheduled_at <= now());
  get diagnostics v_rows = row_count;
  v_total := v_total + v_rows;

  update public.products set status = 'published'
   where (status = 'pending' and auto_publish_at is not null and auto_publish_at <= now())
      or (status = 'scheduled' and scheduled_at <= now());
  get diagnostics v_rows = row_count;
  v_total := v_total + v_rows;

  update public.events set status = 'published'
   where status = 'scheduled' and scheduled_at <= now();
  get diagnostics v_rows = row_count;
  v_total := v_total + v_rows;

  return v_total;
end;
$$;

-- ---------- Audit trail: now says WHY something went live ----------
-- by = 'user' (a person), 'system' (the review timer) or 'scheduler' (a scheduled time arrived).
create or replace function public.audit_content_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text  := case tg_table_name when 'posts' then 'post' when 'events' then 'event' else 'product' end;
  v_json jsonb := to_jsonb(new);
  v_from text  := case when tg_op = 'UPDATE' then old.status end;
  v_by   text;
begin
  if tg_op = 'INSERT' and new.status = 'draft' then
    return null;
  end if;
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;

  v_by := case
            when auth.uid() is not null then 'user'
            when v_from = 'scheduled'   then 'scheduler'
            else 'system'
          end;

  insert into public.audit_log (actor, action, details)
  values (
    auth.uid(),
    'content.status',
    jsonb_build_object(
      'kind',  v_kind,
      'id',    new.id,
      'title', coalesce(v_json ->> 'title', v_json ->> 'name'),
      'from',  v_from,
      'to',    new.status,
      'at',    v_json ->> 'scheduled_at',
      'by',    v_by
    )
  );
  return null;
end;
$$;

-- ---------- One list across all content (now includes the schedule time) ----------
drop function public.content_list(text, text, boolean, text, integer, integer);

create function public.content_list(
  p_kind   text    default null,
  p_status text    default null,
  p_mine   boolean default false,
  p_search text    default null,
  p_limit  integer default 20,
  p_offset integer default 0
)
returns table (
  kind         text,
  id           uuid,
  slug         text,
  title        text,
  status       text,
  updated_at   timestamptz,
  created_by   uuid,
  scheduled_at timestamptz,
  total        bigint
)
language sql
stable
set search_path = ''
as $$
  with all_rows as (
    select 'post'::text as kind, p.id, p.slug, p.title, p.status, p.updated_at, p.created_by, p.scheduled_at
      from public.posts p
    union all
    select 'event', e.id, e.slug, e.title, e.status, e.updated_at, e.created_by, e.scheduled_at
      from public.events e
    union all
    select 'product', d.id, d.slug, d.name, d.status, d.updated_at, d.created_by, d.scheduled_at
      from public.products d
  )
  select a.kind, a.id, a.slug, a.title, a.status, a.updated_at, a.created_by, a.scheduled_at, count(*) over ()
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

-- ---------- Activity log (Owner only) ----------
create function public.audit_feed(
  p_group  text    default null,    -- null = everything, or 'content', 'roles', 'site'
  p_limit  integer default 30,
  p_offset integer default 0
)
returns table (
  a_at      timestamptz,
  a_action  text,
  a_actor   text,
  a_target  text,
  a_details jsonb,
  a_total   bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('audit.view') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  return query
  select a.at,
         a.action,
         nullif(pa.display_name, ''),
         nullif(pt.display_name, ''),
         a.details,
         count(*) over ()
  from public.audit_log a
  left join public.profiles pa on pa.id = a.actor
  left join public.profiles pt on pt.id = a.target_user
  where p_group is null
     or (p_group = 'content' and a.action = 'content.status')
     or (p_group = 'roles'   and a.action = 'role.set')
     or (p_group = 'site'    and a.action = 'site.build')
  order by a.at desc
  limit  least(greatest(coalesce(p_limit, 30), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke execute on function public.audit_feed(text, integer, integer) from public, anon;
grant  execute on function public.audit_feed(text, integer, integer) to authenticated;

-- ---------- "Has the published content changed?" ----------
-- A short fingerprint of everything the public site is built from. Visitors can already read all
-- of this, so signed-out access is fine. It runs with the caller's rights (Row Level Security applies).
create function public.content_stamp()
returns text
language sql
stable
set search_path = ''
as $$
  select md5(coalesce(string_agg(s.x, '|' order by s.x), ''))
  from (
    select 'p:' || p.id::text || ':' || p.updated_at::text as x
      from public.posts p where p.status = 'published'
    union all
    select 'e:' || e.id::text || ':' || e.updated_at::text
      from public.events e where e.status = 'published'
    union all
    select 'd:' || d.id::text || ':' || d.updated_at::text
      from public.products d where d.status = 'published'
    union all
    select 'c:' || c.slug || ':' || c.name || ':' || c.description || ':' || c.sort_order::text
      from public.categories c
  ) s;
$$;

revoke execute on function public.content_stamp() from public;
grant  execute on function public.content_stamp() to anon, authenticated;