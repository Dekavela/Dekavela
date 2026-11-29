-- db/007_events_checks.sql
-- The schedule is free-form JSON, so the database checks what is inside it.

create function public.events_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
  org  text;
begin
  if jsonb_typeof(new.schedule) is distinct from 'array' then
    raise exception 'invalid_schedule' using errcode = 'P0001';
  end if;

  for item in select * from jsonb_array_elements(new.schedule) loop
    if jsonb_typeof(item) is distinct from 'object'
       or jsonb_typeof(item -> 'time')  is distinct from 'string'
       or jsonb_typeof(item -> 'title') is distinct from 'string'
       or char_length(item ->> 'time')  not between 1 and 20
       or char_length(item ->> 'title') not between 1 and 150 then
      raise exception 'invalid_schedule' using errcode = 'P0001';
    end if;
  end loop;

  foreach org in array new.organizers loop
    if char_length(org) not between 1 and 80 then
      raise exception 'invalid_organizers' using errcode = 'P0001';
    end if;
  end loop;

  return new;
end;
$$;

revoke execute on function public.events_validate() from public, anon, authenticated;

create trigger events_validate_trg
before insert or update on public.events
for each row execute function public.events_validate();