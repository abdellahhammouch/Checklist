-- Run as database owner in a new, dedicated Supabase project, before Alembic.
-- Keep this schema outside the Supabase Data API's exposed schema list.
begin;
create schema hub;
revoke all on schema hub from public, anon, authenticated;
create role hub_runtime login nosuperuser nocreatedb nocreaterole noinherit;
grant usage on schema hub to hub_runtime;
commit;
-- Set this role's password privately with psql's \password hub_runtime command.
