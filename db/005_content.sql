-- db/005_content.sql
-- Content tables: categories, events, posts.
-- Visitors can read PUBLISHED rows only. Staff write according to the permissions from 004.

-- ---------- Shared trigger helpers ----------
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Slugs are part of public URLs and like records, so the website may never change them.
-- (auth.uid() is null in the SQL editor, so you can still fix a typo there.)
create function public.lock_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.slug is distinct from old.slug and auth.uid() is not null then
    raise exception 'slug_locked' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- The author of a row is whoever is signed in. The browser cannot choose it.
create function public.set_created_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
  end if;
  return new;
end;
$$;

-- Publishing and unpublishing need their own permission (argument 1).
-- RLS alone cannot do this, because "status" is just another column.
create function public.guard_publish()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new; -- SQL editor / server tools. Website visitors always have a uid or cannot write at all.
  end if;

  if (tg_op = 'INSERT' and new.status = 'published')
     or (tg_op = 'UPDATE' and new.status is distinct from old.status) then
    if not public.has_permission(tg_argv[0]) then
      raise exception 'not_allowed' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.lock_slug()        from public, anon, authenticated;
revoke execute on function public.set_created_by()   from public, anon, authenticated;
revoke execute on function public.guard_publish()    from public, anon, authenticated;

-- Image addresses must point into our own "content" storage bucket.
create domain public.storage_url as text
  constraint storage_url_format check (
    value ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/content/'
    and char_length(value) <= 400
  );

-- ---------- Categories ----------
create table public.categories (
  slug        text primary key,
  name        text        not null,
  description text        not null default '',
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now(),
  constraint categories_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  constraint categories_name_len    check (char_length(name) between 1 and 60),
  constraint categories_desc_len    check (char_length(description) <= 300)
);

create trigger categories_lock_slug_trg
before update on public.categories
for each row execute function public.lock_slug();

-- ---------- Events ----------
create table public.events (
  id          uuid primary key default gen_random_uuid(),
  slug        text        not null unique,
  title       text        not null,
  summary     text        not null default '',
  description text        not null default '',       -- paragraphs separated by a blank line
  starts_at   timestamptz not null,
  ends_at     timestamptz,
  location    text        not null default '',
  cover_url   public.storage_url,
  schedule    jsonb       not null default '[]'::jsonb, -- [{"time":"09:00","title":"Doors open"}]
  organizers  text[]      not null default '{}',
  status      text        not null default 'draft',
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint events_slug_format check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120 and slug <> 'archive'),
  constraint events_title_len       check (char_length(title) between 1 and 150),
  constraint events_summary_len     check (char_length(summary) <= 300),
  constraint events_description_len check (char_length(description) <= 20000),
  constraint events_location_len    check (char_length(location) <= 150),
  constraint events_dates_order     check (ends_at is null or ends_at >= starts_at),
  constraint events_schedule_shape  check (jsonb_typeof(schedule) = 'array' and jsonb_array_length(schedule) <= 50),
  constraint events_organizers_size check (cardinality(organizers) <= 20),
  constraint events_status_valid    check (status in ('draft', 'published'))
);
create index events_starts_idx on public.events (starts_at desc);
create index events_status_idx on public.events (status, starts_at desc);

create trigger events_set_created_by_trg before insert on public.events
  for each row execute function public.set_created_by();
create trigger events_touch_trg before update on public.events
  for each row execute function public.touch_updated_at();
create trigger events_lock_slug_trg before update on public.events
  for each row execute function public.lock_slug();
create trigger events_guard_publish_trg before insert or update on public.events
  for each row execute function public.guard_publish('events.publish');

-- ---------- Posts ----------
create table public.posts (
  id           uuid primary key default gen_random_uuid(),
  slug         text        not null unique,
  title        text        not null,
  description  text        not null default '',      -- paragraphs separated by a blank line
  author       text        not null default '',
  published_at timestamptz not null default now(),   -- the date shown on the site
  category     text        not null references public.categories (slug) on delete restrict,
  tags         text[]      not null default '{}',
  event_id     uuid references public.events (id) on delete set null,
  image_url    public.storage_url,
  thumb_url    public.storage_url,
  width        integer,
  height       integer,
  alt          text,
  download_url public.storage_url,
  status       text        not null default 'draft',
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint posts_slug_format check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120
    and slug not in ('page', 'category', 'tag')),
  constraint posts_title_len       check (char_length(title) between 1 and 150),
  constraint posts_description_len check (char_length(description) <= 20000),
  constraint posts_author_len      check (char_length(author) <= 100),
  constraint posts_alt_len         check (alt is null or char_length(alt) <= 300),
  constraint posts_tags_size       check (cardinality(tags) <= 10 and char_length(array_to_string(tags, ' ')) <= 400),
  constraint posts_dims            check (
    (width is null or width between 1 and 20000) and (height is null or height between 1 and 20000)),
  constraint posts_status_valid    check (status in ('draft', 'published'))
);
create index posts_status_date_idx on public.posts (status, published_at desc);
create index posts_category_idx    on public.posts (category);
create index posts_event_idx       on public.posts (event_id);

create trigger posts_set_created_by_trg before insert on public.posts
  for each row execute function public.set_created_by();
create trigger posts_touch_trg before update on public.posts
  for each row execute function public.touch_updated_at();
create trigger posts_lock_slug_trg before update on public.posts
  for each row execute function public.lock_slug();
create trigger posts_guard_publish_trg before insert or update on public.posts
  for each row execute function public.guard_publish('posts.publish');

-- When a post is deleted, its likes go with it.
create function public.posts_cleanup_likes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.post_likes       where post_slug = old.slug;
  delete from public.post_like_counts where post_slug = old.slug;
  return old;
end;
$$;
revoke execute on function public.posts_cleanup_likes() from public, anon, authenticated;

create trigger posts_cleanup_likes_trg after delete on public.posts
  for each row execute function public.posts_cleanup_likes();

-- ---------- Row Level Security ----------
alter table public.categories enable row level security;
alter table public.events     enable row level security;
alter table public.posts      enable row level security;

revoke all on public.categories, public.events, public.posts from anon, authenticated;
grant select                  on public.categories, public.events, public.posts to anon, authenticated;
grant insert, update, delete  on public.categories, public.events, public.posts to authenticated;

-- Categories: everyone reads, managers write.
create policy "categories_read"   on public.categories for select to anon, authenticated using (true);
create policy "categories_insert" on public.categories for insert to authenticated
  with check ( (select public.has_permission('categories.manage')) );
create policy "categories_update" on public.categories for update to authenticated
  using      ( (select public.has_permission('categories.manage')) )
  with check ( (select public.has_permission('categories.manage')) );
create policy "categories_delete" on public.categories for delete to authenticated
  using ( (select public.has_permission('categories.manage')) );

-- Events: visitors see published rows; staff also see drafts.
create policy "events_read" on public.events for select to anon, authenticated
  using ( status = 'published' or (select public.has_permission('events.edit')) );
create policy "events_insert" on public.events for insert to authenticated
  with check ( (select public.has_permission('events.create')) );
create policy "events_update" on public.events for update to authenticated
  using      ( (select public.has_permission('events.edit')) )
  with check ( (select public.has_permission('events.edit')) );
create policy "events_delete" on public.events for delete to authenticated
  using ( (select public.has_permission('events.delete')) );

-- Posts: same pattern.
create policy "posts_read" on public.posts for select to anon, authenticated
  using ( status = 'published' or (select public.has_permission('posts.edit')) );
create policy "posts_insert" on public.posts for insert to authenticated
  with check ( (select public.has_permission('posts.create')) );
create policy "posts_update" on public.posts for update to authenticated
  using      ( (select public.has_permission('posts.edit')) )
  with check ( (select public.has_permission('posts.edit')) );
create policy "posts_delete" on public.posts for delete to authenticated
  using ( (select public.has_permission('posts.delete')) );

-- ---------- Image storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('content', 'content', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])  -- 5 MB max
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Anyone can view the files by address (public bucket). Only staff with upload permission can change them.
create policy "content_select_staff" on storage.objects for select to authenticated
  using ( bucket_id = 'content' and (select public.has_permission('uploads.write')) );

create policy "content_insert_staff" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'content'
    and (storage.foldername(name))[1] in ('posts', 'events', 'products')
    and (select public.has_permission('uploads.write'))
  );

create policy "content_update_staff" on storage.objects for update to authenticated
  using      ( bucket_id = 'content' and (select public.has_permission('uploads.write')) )
  with check ( bucket_id = 'content' and (select public.has_permission('uploads.write')) );

create policy "content_delete_staff" on storage.objects for delete to authenticated
  using ( bucket_id = 'content' and (select public.has_permission('uploads.write')) );

-- ---------- Likes now require a real, published post ----------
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