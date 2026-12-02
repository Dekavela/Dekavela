-- db/013_review.sql
-- Review step: editors submit, admins approve.
-- Posts and products publish by themselves if nobody reviews them in time. Events never do.
-- Every status change is written to the audit log.

-- ---------- Columns ----------
alter table public.events   add column submitted_at timestamptz, add column auto_publish_at timestamptz, add column review_note text;
alter table public.posts    add column submitted_at timestamptz, add column auto_publish_at timestamptz, add column review_note text;
alter table public.products add column submitted_at timestamptz, add column auto_publish_at timestamptz, add column review_note text;

alter table public.events   add constraint events_review_note_len   check (review_note is null or char_length(review_note) <= 300);
alter table public.posts    add constraint posts_review_note_len    check (review_note is null or char_length(review_note) <= 300);
alter table public.products add constraint products_review_note_len check (review_note is null or char_length(review_note) <= 300);

-- New status: 'pending' = waiting for review
alter table public.events   drop constraint events_status_valid;
alter table public.events   add  constraint events_status_valid   check (status in ('draft', 'pending', 'published'));
alter table public.posts    drop constraint posts_status_valid;
alter table public.posts    add  constraint posts_status_valid    check (status in ('draft', 'pending', 'published'));
alter table public.products drop constraint products_status_valid;
alter table public.products add  constraint products_status_valid check (status in ('draft', 'pending', 'published'));

create index posts_pending_idx    on public.posts    (auto_publish_at) where status = 'pending';
create index products_pending_idx on public.products (auto_publish_at) where status = 'pending';

-- ---------- Only admins publish now ----------
update public.permissions
   set min_role = 'admin',
       description = 'Approve and publish posts'
 where permission = 'posts.publish';
update public.permissions
   set min_role = 'admin',
       description = 'Approve and publish marketplace products'
 where permission = 'products.publish';

-- ---------- How long a submission waits (minutes). 0 = an admin must approve it ----------
-- To change the time later, edit the number and run this block again.
create or replace function public.review_minutes(p_kind text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'posts'    then 20
    when 'products' then 20
    else 0
  end;
$$;

-- ---------- Who may move an item between statuses ----------
-- Anyone who can edit may move draft -> pending (submit) and pending -> draft (withdraw).
-- Everything else needs the publish permission. Replaces the version from 005.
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

-- ---------- The browser cannot choose the timer ----------
create function public.review_stamp()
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

  if new.status <> 'draft' then
    new.review_note := null;                         -- a "sent back" note only lives on drafts
  end if;
  return new;
end;
$$;
revoke execute on function public.review_stamp() from public, anon, authenticated;

create trigger events_review_stamp_trg   before insert or update on public.events
  for each row execute function public.review_stamp();
create trigger posts_review_stamp_trg    before insert or update on public.posts
  for each row execute function public.review_stamp();
create trigger products_review_stamp_trg before insert or update on public.products
  for each row execute function public.review_stamp();

-- ---------- Every status change goes to the audit log ----------
create function public.audit_content_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind  text := case tg_table_name when 'posts' then 'post' when 'events' then 'event' else 'product' end;
  v_json  jsonb := to_jsonb(new);
begin
  if tg_op = 'INSERT' and new.status = 'draft' then
    return null;
  end if;
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;

  insert into public.audit_log (actor, action, details)
  values (
    auth.uid(),
    'content.status',
    jsonb_build_object(
      'kind',  v_kind,
      'id',    new.id,
      'title', coalesce(v_json ->> 'title', v_json ->> 'name'),
      'from',  case when tg_op = 'UPDATE' then old.status end,
      'to',    new.status,
      'by',    case when auth.uid() is null then 'system' else 'user' end
    )
  );
  return null;
end;
$$;
revoke execute on function public.audit_content_status() from public, anon, authenticated;

create trigger events_audit_trg   after insert or update on public.events
  for each row execute function public.audit_content_status();
create trigger posts_audit_trg    after insert or update on public.posts
  for each row execute function public.audit_content_status();
create trigger products_audit_trg after insert or update on public.products
  for each row execute function public.audit_content_status();

-- ---------- The review queue (what the Review page and the dashboard read) ----------
create function public.review_queue()
returns table (
  kind            text,
  id              uuid,
  title           text,
  author          text,
  submitted_at    timestamptz,
  auto_publish_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return;
  end if;

  return query
  select q.kind, q.id, q.title, q.author, q.submitted_at, q.auto_publish_at
  from (
    select 'post'::text as kind, p.id, p.title::text, nullif(pr.display_name, '')::text as author,
           p.submitted_at, p.auto_publish_at
      from public.posts p
      left join public.profiles pr on pr.id = p.created_by
     where p.status = 'pending' and (select public.has_permission('posts.edit'))
    union all
    select 'event'::text, e.id, e.title::text, nullif(pr.display_name, '')::text,
           e.submitted_at, e.auto_publish_at
      from public.events e
      left join public.profiles pr on pr.id = e.created_by
     where e.status = 'pending' and (select public.has_permission('events.edit'))
    union all
    select 'product'::text, d.id, d.name::text, nullif(pr.display_name, '')::text,
           d.submitted_at, d.auto_publish_at
      from public.products d
      left join public.profiles pr on pr.id = d.created_by
     where d.status = 'pending' and (select public.has_permission('products.edit'))
  ) q
  order by q.submitted_at asc nulls last
  limit 100;
end;
$$;

revoke execute on function public.review_queue() from public, anon;
grant  execute on function public.review_queue() to authenticated;

-- ---------- The automatic publisher ----------
create function public.auto_publish_due()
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
   where status = 'pending' and auto_publish_at is not null and auto_publish_at <= now();
  get diagnostics v_rows = row_count;
  v_total := v_total + v_rows;

  update public.products set status = 'published'
   where status = 'pending' and auto_publish_at is not null and auto_publish_at <= now();
  get diagnostics v_rows = row_count;
  v_total := v_total + v_rows;

  return v_total;
end;
$$;
revoke execute on function public.auto_publish_due() from public, anon, authenticated;

-- Runs every minute inside the database, so it costs nothing extra.
-- If the next line fails, enable "pg_cron" under Database > Extensions in Supabase, then run it again.
create extension if not exists pg_cron;
select cron.schedule('auto-publish-reviews', '* * * * *', 'select public.auto_publish_due()');