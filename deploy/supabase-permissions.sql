-- Reapply after migrations. Run as the database owner.
begin;
revoke all on all tables in schema hub from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema hub to hub_runtime;
revoke all on hub.alembic_version from hub_runtime;
revoke update, delete on hub.audit from hub_runtime;
commit;
