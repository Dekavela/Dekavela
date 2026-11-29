-- db/009_site_publish.sql
-- The "Publish site" button: who may start a rebuild, and how often.

insert into public.permissions (permission, min_role, description) values
  ('site.publish', 'editor', 'Start a rebuild so new content goes live')
on conflict (permission) do nothing;

-- Called by the Edge Function BEFORE it contacts GitHub.
-- Raises an error unless the signed-in person may publish and is not going too fast.
create function public.request_site_build()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_last  timestamptz;
begin
  if v_actor is null or not public.has_permission('site.publish') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  -- One request at a time, so two people clicking together cannot both pass the check below.
  perform pg_advisory_xact_lock(hashtext('site_build'));

  -- Whole-site cooldown: at most one rebuild per minute.
  select max(at) into v_last from public.audit_log where action = 'site.build';
  if v_last is not null and v_last > now() - interval '60 seconds' then
    raise exception 'cooldown' using errcode = 'P0001';
  end if;

  -- Per person: at most 10 per hour.
  perform public.hit_rate_limit('build:' || v_actor::text, 10);

  insert into public.audit_log (actor, action, details)
  values (v_actor, 'site.build', '{}'::jsonb);

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.request_site_build() from public, anon;
grant  execute on function public.request_site_build() to authenticated;