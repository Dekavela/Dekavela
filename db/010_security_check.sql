-- db/010_security_check.sql
-- Read-only. Every row returned is a problem. No rows = pass.

-- 1. Tables in public without Row Level Security
select 'table without RLS' as problem, c.relname::text as detail
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity

union all
-- 2. Security-definer functions without a fixed search_path
select 'security definer without search_path', p.oid::regprocedure::text
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
  and not exists (
    select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) cfg where cfg like 'search_path=%'
  )

union all
-- 3. Functions signed-out visitors can run, other than the three intended ones
select 'anon can execute', p.oid::regprocedure::text
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prokind = 'f'
  and has_function_privilege('anon', p.oid, 'execute')
  and p.proname not in ('has_permission', 'get_like_state', 'toggle_like', 'content_stamp', 'get_comments')

union all
-- 4. Anything signed-out visitors may do to tables besides reading
select 'anon table privilege', (g.table_name::text || ' ' || g.privilege_type::text)
from information_schema.role_table_grants g
where g.table_schema = 'public' and g.grantee = 'anon' and g.privilege_type <> 'SELECT'

union all
-- 5. Signed-out visitors may only read the public content tables
select 'anon can read', g.table_name::text
from information_schema.role_table_grants g
where g.table_schema = 'public' and g.grantee = 'anon' and g.privilege_type = 'SELECT'
  and g.table_name::text not in ('categories', 'events', 'posts', 'products',
                                 'org_settings', 'org_divisions', 'org_members', 'org_history')

union all
-- 6. Signed-in users may only write to the content tables
select 'authenticated write privilege', (g.table_name::text || ' ' || g.privilege_type::text)
from information_schema.role_table_grants g
where g.table_schema = 'public' and g.grantee = 'authenticated'
  and g.privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
  and g.table_name::text not in ('categories', 'events', 'posts', 'products',
                                 'org_settings', 'org_divisions', 'org_members', 'org_history')