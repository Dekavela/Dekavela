-- db/008_products_stats.sql
-- Marketplace products and the dashboard statistics function.

-- Editors can publish products (change min_role if you want only admins to).
insert into public.permissions (permission, min_role, description) values
  ('products.publish', 'editor', 'Publish and unpublish marketplace products')
on conflict (permission) do nothing;

-- ---------- Products ----------
create table public.products (
  id            uuid primary key default gen_random_uuid(),
  slug          text        not null unique,
  name          text        not null,
  description   text        not null default '',        -- paragraphs separated by a blank line
  price_idr     integer,                                -- null = "ask for price"
  category      text        not null default 'other',
  availability  text        not null default 'available',
  image_urls    public.storage_url[] not null default '{}',  -- display versions, first = main
  thumb_urls    public.storage_url[] not null default '{}',  -- same order as image_urls
  contact_type  text,                                   -- null = use the site-wide default
  contact_value text,
  featured      boolean     not null default false,
  status        text        not null default 'draft',
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint products_slug_format check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120 and slug not in ('page', 'category')),
  constraint products_name_len        check (char_length(name) between 1 and 100),
  constraint products_description_len check (char_length(description) <= 5000),
  constraint products_price_range     check (price_idr is null or price_idr between 0 and 1000000000),
  constraint products_category_valid  check (category in ('merchandise', 'stickers', 'apparel', 'services', 'other')),
  constraint products_availability_valid check (availability in ('available', 'preorder', 'sold_out')),
  constraint products_images_count    check (cardinality(image_urls) <= 5),
  constraint products_images_match    check (cardinality(image_urls) = cardinality(thumb_urls)),
  constraint products_images_no_nulls check (
    array_position(image_urls::text[], null) is null and array_position(thumb_urls::text[], null) is null),
  constraint products_contact_pair    check ((contact_type is null) = (contact_value is null)),
  constraint products_contact_format  check (
    contact_type is null or (
      (contact_type = 'whatsapp'  and contact_value ~ '^[1-9][0-9]{7,14}$')
      or (contact_type = 'instagram' and contact_value ~ '^[A-Za-z0-9._]{1,30}$')
      or (contact_type = 'email'     and contact_value ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_value) <= 120)
      or (contact_type = 'link'      and contact_value ~ '^https://[^\s]+$' and char_length(contact_value) <= 300)
    )),
  constraint products_status_valid    check (status in ('draft', 'published'))
);
create index products_status_idx   on public.products (status, created_at desc);
create index products_category_idx on public.products (category);

create trigger products_set_created_by_trg before insert on public.products
  for each row execute function public.set_created_by();
create trigger products_touch_trg before update on public.products
  for each row execute function public.touch_updated_at();
create trigger products_lock_slug_trg before update on public.products
  for each row execute function public.lock_slug();
create trigger products_guard_publish_trg before insert or update on public.products
  for each row execute function public.guard_publish('products.publish');

-- ---------- Row Level Security ----------
alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant select                 on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

create policy "products_read" on public.products for select to anon, authenticated
  using ( status = 'published' or (select public.has_permission('products.edit')) );
create policy "products_insert" on public.products for insert to authenticated
  with check ( (select public.has_permission('products.create')) );
create policy "products_update" on public.products for update to authenticated
  using      ( (select public.has_permission('products.edit')) )
  with check ( (select public.has_permission('products.edit')) );
create policy "products_delete" on public.products for delete to authenticated
  using ( (select public.has_permission('products.delete')) );

-- ---------- Dashboard statistics ----------
-- One door for all the numbers. Staff only. The user count is for admins only.
create function public.dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('posts.edit') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  return jsonb_build_object(
    'posts_published',    (select count(*) from public.posts    where status = 'published'),
    'posts_draft',        (select count(*) from public.posts    where status = 'draft'),
    'events_upcoming',    (select count(*) from public.events e
                            where e.status = 'published'
                              and coalesce(
                                    e.ends_at,
                                    (date_trunc('day', e.starts_at at time zone 'Asia/Jakarta')
                                       + interval '1 day' - interval '1 second') at time zone 'Asia/Jakarta'
                                  ) >= now()),
    'events_draft',       (select count(*) from public.events   where status = 'draft'),
    'products_published', (select count(*) from public.products where status = 'published'),
    'products_draft',     (select count(*) from public.products where status = 'draft'),
    'likes_total',        (select coalesce(sum(like_count), 0) from public.post_like_counts),
    'users_total',        case when public.has_permission('users.view')
                               then (select count(*) from public.profiles) else null end
  );
end;
$$;

revoke execute on function public.dashboard_stats() from public, anon;
grant  execute on function public.dashboard_stats() to authenticated;