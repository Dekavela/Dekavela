-- db/004_roles.sql
-- Role-based access control. Roles live in profiles.role (set up in 002).
-- Rule: the browser never decides what someone may do. The database does.

-- ---------- Role ranking ----------
create function public.role_rank(p_role text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_role
    when 'user'        then 1
    when 'editor'      then 2
    when 'admin'       then 3
    when 'super_admin' then 4
    else 0
  end;
$$;

revoke execute on function public.role_rank(text) from public, anon, authenticated;

-- ---------- Permissions: each one has a minimum role ----------
create table public.permissions (
  permission  text primary key,
  min_role    text not null check (min_role in ('user', 'editor', 'admin', 'super_admin')),
  description text not null default ''
);

alter table public.permissions enable row level security;
revoke all on public.permissions from anon, authenticated;
-- No policies: only the functions below read this table.

insert into public.permissions (permission, min_role, description) values
  ('posts.create',     'editor',      'Create gallery posts'),
  ('posts.edit',       'editor',      'Edit gallery posts'),
  ('posts.publish',    'editor',      'Publish and unpublish posts'),
  ('posts.delete',     'admin',       'Delete posts'),
  ('events.create',    'editor',      'Create events'),
  ('events.edit',      'editor',      'Edit events'),
  ('events.publish',   'admin',       'Publish, unpublish and archive events'),
  ('events.delete',    'admin',       'Delete events'),
  ('products.create',  'editor',      'Add marketplace products'),
  ('products.edit',    'editor',      'Edit marketplace products'),
  ('products.delete',  'admin',       'Delete marketplace products'),
  ('uploads.write',    'editor',      'Upload images'),
  ('categories.manage','admin',       'Manage categories and tags'),
  ('users.view',       'admin',       'View registered accounts'),
  ('users.set_editor', 'admin',       'Move accounts between user and editor'),
  ('users.set_admin',  'super_admin', 'Assign or revoke admin and super_admin'),
  ('settings.manage',  'super_admin', 'Change organization-level settings'),
  ('audit.view',       'super_admin', 'Read the audit log')
on conflict (permission) do nothing;

-- ---------- Audit log ----------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor       uuid references auth.users (id) on delete set null,
  action      text        not null,
  target_user uuid references auth.users (id) on delete set null,
  details     jsonb       not null default '{}'::jsonb
);
create index audit_log_at_idx on public.audit_log (at desc);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
-- Writes happen only inside the functions below.

-- ---------- Does the current user have a permission? ----------
-- Unknown permissions and signed-out visitors always get false (fail closed).
create function public.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select public.role_rank(p.role) >= public.role_rank(perm.min_role)
    from public.profiles p
    cross join public.permissions perm
    where p.id = (select auth.uid())
      and perm.permission = p_permission
  ), false);
$$;

revoke execute on function public.has_permission(text) from public;
grant  execute on function public.has_permission(text) to anon, authenticated;

create policy "audit_select_permitted" on public.audit_log
  for select to authenticated
  using ( (select public.has_permission('audit.view')) );

-- ---------- What can I do? (used by the website to show or hide buttons) ----------
-- This is only for the interface. The database still checks every real action itself.
create function public.my_access()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'role', p.role,
    'permissions', coalesce((
      select jsonb_agg(perm.permission order by perm.permission)
      from public.permissions perm
      where public.role_rank(p.role) >= public.role_rank(perm.min_role)
    ), '[]'::jsonb)
  )
  from public.profiles p
  where p.id = (select auth.uid());
$$;

revoke execute on function public.my_access() from public, anon;
grant  execute on function public.my_access() to authenticated;

-- ---------- List accounts (admins only) ----------
create function public.admin_list_users(
  p_search text    default null,
  p_limit  integer default 20,
  p_offset integer default 0
)
returns table (
  id           uuid,
  email        text,
  display_name text,
  role         text,
  created_at   timestamptz,
  total        bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text := nullif(trim(coalesce(p_search, '')), '');
begin
  if not public.has_permission('users.view') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  return query
  select p.id,
         u.email::text,
         p.display_name,
         p.role,
         p.created_at,
         count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  where v_search is null
     or position(lower(v_search) in lower(coalesce(u.email, ''))) > 0
     or position(lower(v_search) in lower(p.display_name)) > 0
  order by p.created_at desc
  limit  least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke execute on function public.admin_list_users(text, integer, integer) from public, anon;
grant  execute on function public.admin_list_users(text, integer, integer) to authenticated;

-- ---------- Assign a role (the ONLY way roles change from the website) ----------
create function public.set_user_role(p_user uuid, p_role text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_old   text;
begin
  -- 1. Must be signed in and allowed to manage roles at all.
  if v_actor is null or not public.has_permission('users.set_editor') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  -- 2. Valid input.
  if p_user is null or p_role is null
     or p_role not in ('user', 'editor', 'admin', 'super_admin') then
    raise exception 'invalid_role' using errcode = 'P0001';
  end if;

  -- 3. Nobody changes their own role.
  if p_user = v_actor then
    raise exception 'cannot_change_own_role' using errcode = 'P0001';
  end if;

  -- 4. The target must exist. Lock the row so two changes cannot collide.
  select p.role into v_old from public.profiles p where p.id = p_user for update;
  if not found then
    raise exception 'user_not_found' using errcode = 'P0001';
  end if;

  if v_old = p_role then
    return jsonb_build_object('user', p_user, 'role', v_old, 'changed', false);
  end if;

  -- 5. Anything involving admin or super_admin (from or to) needs the higher permission.
  if v_old in ('admin', 'super_admin') or p_role in ('admin', 'super_admin') then
    if not public.has_permission('users.set_admin') then
      raise exception 'not_allowed' using errcode = 'P0001';
    end if;
  end if;

  update public.profiles set role = p_role where id = p_user;

  insert into public.audit_log (actor, action, target_user, details)
  values (v_actor, 'role.set', p_user, jsonb_build_object('from', v_old, 'to', p_role));

  return jsonb_build_object('user', p_user, 'role', p_role, 'changed', true);
end;
$$;

revoke execute on function public.set_user_role(uuid, text) from public, anon;
grant  execute on function public.set_user_role(uuid, text) to authenticated;