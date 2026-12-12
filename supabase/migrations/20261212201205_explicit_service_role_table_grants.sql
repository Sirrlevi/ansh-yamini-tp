-- Explicitly grant the Edge Function service role access to platform tables.
begin;
grant all on table public.profiles, public.proposals, public.proposal_assets, public.templates to service_role;
grant usage, select on all sequences in schema public to service_role;
commit;
