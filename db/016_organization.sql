-- db/016_organization.sql
-- The About page content: details, divisions, members (per term) and history.
-- Everyone can read it. Only people with org.manage (Admin, Owner) can change it.

insert into public.permissions (permission, min_role, description) values
  ('org.manage', 'admin', 'Edit the About page: details, members, divisions and history')
on conflict (permission) do nothing;

-- ---------- Details (always exactly one row) ----------
create table public.org_settings (
  id          boolean primary key default true,
  full_name   text        not null default '',
  school      text        not null default '',
  department  text        not null default '',
  founded     text        not null default '',
  term        text        not null default '',          -- the CURRENT term, for example 2026/2027
  intro       text        not null default '',
  vision      text        not null default '',
  missions    text[]      not null default '{}',
  updated_at  timestamptz not null default now(),
  constraint org_settings_single check (id),
  constraint org_settings_full_name  check (char_length(full_name)  <= 80),
  constraint org_settings_school     check (char_length(school)     <= 100),
  constraint org_settings_department check (char_length(department) <= 100),
  constraint org_settings_founded    check (char_length(founded)    <= 40),
  constraint org_settings_term       check (char_length(term)       <= 30),
  constraint org_settings_intro      check (char_length(intro)      <= 2000),
  constraint org_settings_vision     check (char_length(vision)     <= 1000),
  constraint org_settings_missions   check (
    cardinality(missions) <= 10 and char_length(array_to_string(missions, E'\n')) <= 3000)
);

-- ---------- Divisions ----------
create table public.org_divisions (
  slug        text primary key,
  name        text        not null,
  description text        not null default '',
  sort_order  integer     not null default 0,
  updated_at  timestamptz not null default now(),
  constraint org_divisions_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  constraint org_divisions_name_len    check (char_length(name) between 1 and 60),
  constraint org_divisions_desc_len    check (char_length(description) <= 400)
);

-- ---------- Members (one row per person per term) ----------
create table public.org_members (
  id          uuid primary key default gen_random_uuid(),
  name        text        not null,
  role        text        not null default '',
  division    text references public.org_divisions (slug) on delete restrict,   -- null = core board
  photo_url   public.storage_url,
  term        text        not null,
  sort_order  integer     not null default 0,
  updated_at  timestamptz not null default now(),
  constraint org_members_name_len check (char_length(name) between 1 and 80),
  constraint org_members_role_len check (char_length(role) <= 80),
  constraint org_members_term_len check (char_length(term) between 1 and 30)
);
create index org_members_term_idx on public.org_members (term, sort_order);

-- ---------- History ----------
create table public.org_history (
  id          uuid primary key default gen_random_uuid(),
  year        text        not null,
  title       text        not null,
  body        text        not null default '',
  sort_order  integer     not null default 0,
  updated_at  timestamptz not null default now(),
  constraint org_history_year_len  check (char_length(year) between 1 and 20),
  constraint org_history_title_len check (char_length(title) between 1 and 100),
  constraint org_history_body_len  check (char_length(body) <= 600)
);

-- ---------- Triggers ----------
create trigger org_settings_touch_trg  before update on public.org_settings
  for each row execute function public.touch_updated_at();
create trigger org_divisions_touch_trg before update on public.org_divisions
  for each row execute function public.touch_updated_at();
create trigger org_members_touch_trg   before update on public.org_members
  for each row execute function public.touch_updated_at();
create trigger org_history_touch_trg   before update on public.org_history
  for each row execute function public.touch_updated_at();
create trigger org_divisions_lock_slug_trg before update on public.org_divisions
  for each row execute function public.lock_slug();

-- ---------- Row Level Security ----------
alter table public.org_settings  enable row level security;
alter table public.org_divisions enable row level security;
alter table public.org_members   enable row level security;
alter table public.org_history   enable row level security;

revoke all on public.org_settings, public.org_divisions, public.org_members, public.org_history
  from anon, authenticated;
grant select on public.org_settings, public.org_divisions, public.org_members, public.org_history
  to anon, authenticated;
grant update                 on public.org_settings to authenticated;       -- the single row is never added or removed
grant insert, update, delete on public.org_divisions, public.org_members, public.org_history to authenticated;

create policy "org_settings_read" on public.org_settings for select to anon, authenticated using (true);
create policy "org_settings_update" on public.org_settings for update to authenticated
  using      ( (select public.has_permission('org.manage')) )
  with check ( (select public.has_permission('org.manage')) );

create policy "org_divisions_read" on public.org_divisions for select to anon, authenticated using (true);
create policy "org_divisions_insert" on public.org_divisions for insert to authenticated
  with check ( (select public.has_permission('org.manage')) );
create policy "org_divisions_update" on public.org_divisions for update to authenticated
  using      ( (select public.has_permission('org.manage')) )
  with check ( (select public.has_permission('org.manage')) );
create policy "org_divisions_delete" on public.org_divisions for delete to authenticated
  using ( (select public.has_permission('org.manage')) );

create policy "org_members_read" on public.org_members for select to anon, authenticated using (true);
create policy "org_members_insert" on public.org_members for insert to authenticated
  with check ( (select public.has_permission('org.manage')) );
create policy "org_members_update" on public.org_members for update to authenticated
  using      ( (select public.has_permission('org.manage')) )
  with check ( (select public.has_permission('org.manage')) );
create policy "org_members_delete" on public.org_members for delete to authenticated
  using ( (select public.has_permission('org.manage')) );

create policy "org_history_read" on public.org_history for select to anon, authenticated using (true);
create policy "org_history_insert" on public.org_history for insert to authenticated
  with check ( (select public.has_permission('org.manage')) );
create policy "org_history_update" on public.org_history for update to authenticated
  using      ( (select public.has_permission('org.manage')) )
  with check ( (select public.has_permission('org.manage')) );
create policy "org_history_delete" on public.org_history for delete to authenticated
  using ( (select public.has_permission('org.manage')) );

-- ---------- Photos: the "org" folder needs org.manage (replaces the policy from 005) ----------
drop policy "content_insert_staff" on storage.objects;
create policy "content_insert_staff" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'content'
    and (select public.has_permission('uploads.write'))
    and (
      (storage.foldername(name))[1] in ('posts', 'events', 'products')
      or ((storage.foldername(name))[1] = 'org' and (select public.has_permission('org.manage')))
    )
  );

-- ---------- Start a new term ----------
-- Keeps the old board in the database under its term name, switches the current term,
-- and (optionally) copies the board over as a starting point.
create function public.start_new_term(p_term text, p_copy boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_term   text := trim(coalesce(p_term, ''));
  v_old    text;
  v_copied integer := 0;
begin
  if auth.uid() is null or not public.has_permission('org.manage') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if char_length(v_term) not between 1 and 30 then
    raise exception 'invalid_term' using errcode = 'P0001';
  end if;

  select s.term into v_old from public.org_settings s where s.id = true for update;
  if not found then
    raise exception 'invalid_term' using errcode = 'P0001';
  end if;
  if v_term = v_old then
    raise exception 'same_term' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.org_members m where m.term = v_term) then
    raise exception 'term_exists' using errcode = 'P0001';
  end if;

  if p_copy then
    insert into public.org_members (name, role, division, photo_url, term, sort_order)
    select m.name, m.role, m.division, m.photo_url, v_term, m.sort_order
      from public.org_members m
     where m.term = v_old;
    get diagnostics v_copied = row_count;
  end if;

  update public.org_settings set term = v_term where id = true;

  insert into public.audit_log (actor, action, details)
  values (auth.uid(), 'org.term',
          jsonb_build_object('from', v_old, 'to', v_term, 'copied', v_copied));

  return jsonb_build_object('from', v_old, 'to', v_term, 'copied', v_copied);
end;
$$;

revoke execute on function public.start_new_term(text, boolean) from public, anon;
grant  execute on function public.start_new_term(text, boolean) to authenticated;

-- ---------- Starting content: the same text that is in organization.ts today ----------
insert into public.org_settings (id, full_name, school, department, founded, term, intro, vision, missions)
values (
  true, 'Dekavela', 'SMKN 7 Malang', 'Desain Komunikasi Visual', '20th November 2026', '2026/2027',
  'lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
  'visi dekavela...',
  array['misi dekavela...', 'misi dekavela...', 'misi dekavela...']
) on conflict (id) do nothing;

insert into public.org_divisions (slug, name, description, sort_order) values
  ('core', 'Core Board', 'The core board of the organization, responsible for overall management and decision-making.', 10),
  ('development', 'Development', 'TODO: what this division does.', 20),
  ('creative', 'Creative', 'TODO: what this division does.', 30),
  ('documentation', 'Documentation', 'TODO: what this division does.', 40),
  ('event', 'Event', 'TODO: what this division does.', 50),
  ('public-relations', 'Public Relations', 'TODO: what this division does.', 60)
on conflict (slug) do nothing;

insert into public.org_members (name, role, division, term, sort_order) values
  ('Pak Stevanus', 'Advisor', null, '2026/2027', 10),
  ('Pak Rokib', 'Advisor', null, '2026/2027', 20),
  ('Nukman', 'Web Developer', 'development', '2026/2027', 30),
  ('Ridwan 1', 'Illustrator', 'creative', '2026/2027', 40),
  ('Ridwan 2', 'Photography/Design Graphic', 'creative', '2026/2027', 50);

insert into public.org_history (year, title, body, sort_order) values
  ('2026', 'The beginning', 'The organization is founded.', 10),
  ('2026', 'A milestone', 'A notable event or achievement occurs.', 20);

-- ---------- Rebuild trigger: the website must notice organization changes ----------
create or replace function public.content_stamp()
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
    union all
    select 'os:' || o.updated_at::text from public.org_settings o
    union all
    select 'od:' || v.slug || ':' || v.updated_at::text from public.org_divisions v
    union all
    select 'om:' || m.id::text || ':' || m.updated_at::text from public.org_members m
    union all
    select 'oh:' || h.id::text || ':' || h.updated_at::text from public.org_history h
  ) s;
$$;

-- ---------- Media library: member photos count as "used" (replaces the version from 014) ----------
create or replace function public.media_list(
  p_filter text    default 'all',
  p_limit  integer default 24,
  p_offset integer default 0
)
returns table (
  m_name    text,
  m_size    bigint,
  m_mime    text,
  m_created timestamptz,
  m_used    text,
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
               limit 1),
             (select 'Member: ' || m.name || ' (' || m.term || ')' from public.org_members m
               where right(coalesce(m.photo_url::text, ''), length(f.sfx)) = f.sfx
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

-- ---------- Activity log: term changes show up under "Website" (replaces the version from 015) ----------
create or replace function public.audit_feed(
  p_group  text    default null,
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
     or (p_group = 'site'    and a.action in ('site.build', 'org.term'))
  order by a.at desc
  limit  least(greatest(coalesce(p_limit, 30), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;