-- db/002_profiles.sql
-- One profile per account. Created automatically when someone registers.

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text        not null default '',
  avatar_url   text,
  role         text        not null default 'user',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint profiles_name_len check (char_length(display_name) <= 60),
  constraint profiles_role_valid check (role in ('user', 'editor', 'admin', 'super_admin')),
  -- avatar_url may only point at our own avatars bucket (stops tracking-pixel URLs).
  constraint profiles_avatar_url_format check (
    avatar_url is null or (
      char_length(avatar_url) <= 300
      and avatar_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/avatars/'
    )
  )
);

-- ---------- Lock the table ----------
alter table public.profiles enable row level security;

-- A signed-in user can read their own profile only.
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ( (select auth.uid()) = id );

-- A signed-in user can update their own row only...
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ( (select auth.uid()) = id )
  with check ( (select auth.uid()) = id );

-- ...and only these two columns. `role` is NOT writable from the browser.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;
-- No insert or delete policies exist: profiles are created by the trigger below.

-- ---------- Create a profile when someone registers ----------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(trim(coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    )), 60)
  );
  -- Note: the role is NEVER read from user-supplied data. It always starts as 'user'.
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------- Keep updated_at fresh ----------
create function public.profiles_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_trg
before update on public.profiles
for each row execute function public.profiles_touch();

revoke execute on function public.profiles_touch() from public, anon, authenticated;

-- ---------- Backfill: profiles for any accounts that already exist ----------
insert into public.profiles (id, display_name)
select id, left(split_part(coalesce(email, ''), '@', 1), 60)
from auth.users
on conflict (id) do nothing;