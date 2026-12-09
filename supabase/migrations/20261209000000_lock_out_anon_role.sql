-- Lock the anon role out of the database.
--
-- The browser has to carry a Supabase API key (now the sb_publishable_ key,
-- before that the legacy anon JWT), so anyone can read it from the page and
-- call the REST API with it. With no signed-in session, those calls run as
-- the `anon` role. Nothing in either app reads data before sign-in (the login,
-- password reset and Request access flows use Supabase Auth or our own server
-- routes), so anon needs no access to the public schema at all.
--
-- Before this migration RLS already returned no rows to anon on every table
-- except department_managers, whose SELECT policy was `true` for every role,
-- so its 8 rows (department name and manager id) were readable without
-- signing in. Anon also kept the default table, sequence and function grants,
-- so RLS was the only thing stopping it.
--
-- This removes those grants and default privileges, and limits
-- department_managers to signed-in users. Grants for authenticated and
-- service_role are left as they were.
-- Shared database: the old app at claims.gibraltar.ca only reads data after
-- sign-in too, so it is unaffected.

-- department_managers: signed-in users only.
drop policy if exists "Everyone can view department managers" on public.department_managers;
create policy "Signed-in users can view department managers"
  on public.department_managers
  for select
  to authenticated
  using (true);

-- Tables, views and sequences.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

-- Functions. Anon gets EXECUTE both directly and through PUBLIC, so revoke
-- both, then give back the explicit grants every other role relied on.
do $$
declare
  fn record;
  grantee text;
begin
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and has_function_privilege('anon', p.oid, 'execute')
      and not exists (  -- leave extension-owned functions alone
        select 1 from pg_depend d
        where d.objid = p.oid and d.deptype = 'e'
      )
  loop
    for grantee in
      select r.rolname
      from pg_roles r
      where r.rolname in ('authenticated', 'service_role', 'supabase_auth_admin')
        and has_function_privilege(r.oid, fn.sig, 'execute')
    loop
      execute format('grant execute on function %s to %I', fn.sig, grantee);
    end loop;
    execute format('revoke execute on function %s from public, anon', fn.sig);
  end loop;
end
$$;

-- New objects created by migrations (run as postgres) stop granting anon.
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon, public;
