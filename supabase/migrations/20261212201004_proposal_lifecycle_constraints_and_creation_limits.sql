-- Production lifecycle constraints and proposal creation guard.
begin;

alter table public.proposals drop constraint if exists proposals_status_check;
alter table public.proposals add constraint proposals_status_check
  check (status in ('draft', 'published', 'expired', 'revoked'));

alter table public.proposals drop constraint if exists proposals_draft_config_size_check;
alter table public.proposals add constraint proposals_draft_config_size_check
  check (pg_column_size(draft_config) < 200000);

alter table public.proposals drop constraint if exists proposals_share_token_hash_check;
alter table public.proposals add constraint proposals_share_token_hash_check
  check (share_token_hash is null or share_token_hash ~ '^[0-9a-f]{64}$');

create unique index if not exists proposals_share_token_hash_unique_idx
  on public.proposals (share_token_hash) where share_token_hash is not null;

alter table public.proposals drop constraint if exists proposals_cleanup_status_check;
alter table public.proposals add constraint proposals_cleanup_status_check
  check (cleanup_status in ('none', 'pending', 'done', 'failed'));

alter table public.proposals drop constraint if exists proposals_cleanup_attempts_check;
alter table public.proposals add constraint proposals_cleanup_attempts_check
  check (cleanup_attempts >= 0);

drop policy if exists proposals_select_own_drafts on public.proposals;
drop policy if exists proposals_select_own on public.proposals;
create policy proposals_select_own on public.proposals
  for select to authenticated using (owner_id = (select auth.uid()));

create or replace function public.limit_proposal_creation()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  if (select count(*) from public.proposals where owner_id = new.owner_id) >= 30 then
    raise exception 'Proposal limit reached (30). Delete an old proposal first.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.proposals where owner_id = new.owner_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'You are creating proposals too quickly. Please wait a little.' using errcode = 'P0001';
  end if;
  return new;
end;
$function$;

revoke execute on function public.limit_proposal_creation() from public, anon, authenticated, service_role;

do $function$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'proposals_limit' and tgrelid = 'public.proposals'::regclass and not tgisinternal
  ) then
    create trigger proposals_limit before insert on public.proposals
      for each row execute function public.limit_proposal_creation();
  end if;
end;
$function$;

commit;
