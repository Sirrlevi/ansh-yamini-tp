-- Production hardening: narrow privileged function access and index FK lookups.
begin;

-- Trigger/event-trigger functions are invoked by PostgreSQL, not through the public Data API.
-- Remove direct RPC execution from every API role while retaining owner execution.
revoke execute on function public.queue_asset_file_delete() from public, anon, authenticated, service_role;
do $function$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated, service_role;
  end if;
end $function$;

-- Prevent future postgres-owned public functions from becoming callable by API roles by default.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated, service_role;

-- Cover the foreign-key lookup paths reported by the database advisor.
create index if not exists abuse_reports_proposal_id_idx on public.abuse_reports (proposal_id);
create index if not exists proposal_assets_proposal_id_idx on public.proposal_assets (proposal_id);
create index if not exists proposals_template_key_idx on public.proposals (template_key);

commit;
