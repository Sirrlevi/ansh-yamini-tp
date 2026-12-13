-- Lock backend-only operational and moderation tables to server-side service role access.
begin;

revoke all on table
  public.abuse_reports,
  public.cleanup_runs,
  public.rate_events,
  public.storage_delete_queue,
  public.user_blocks
from public, anon, authenticated;

grant all on table
  public.abuse_reports,
  public.cleanup_runs,
  public.rate_events,
  public.storage_delete_queue,
  public.user_blocks
to service_role;

-- Explicit deny policies document intent and protect against accidental grants.
drop policy if exists backend_only_deny on public.abuse_reports;
create policy backend_only_deny on public.abuse_reports
  for all to anon, authenticated using (false) with check (false);

drop policy if exists backend_only_deny on public.cleanup_runs;
create policy backend_only_deny on public.cleanup_runs
  for all to anon, authenticated using (false) with check (false);

drop policy if exists backend_only_deny on public.rate_events;
create policy backend_only_deny on public.rate_events
  for all to anon, authenticated using (false) with check (false);

drop policy if exists backend_only_deny on public.storage_delete_queue;
create policy backend_only_deny on public.storage_delete_queue
  for all to anon, authenticated using (false) with check (false);

drop policy if exists backend_only_deny on public.user_blocks;
create policy backend_only_deny on public.user_blocks
  for all to anon, authenticated using (false) with check (false);

grant usage, select, update on sequence
  public.abuse_reports_id_seq,
  public.cleanup_runs_id_seq,
  public.rate_events_id_seq,
  public.storage_delete_queue_id_seq
to service_role;

-- Future tables created by the migration owner won't silently inherit browser-role grants.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

commit;
