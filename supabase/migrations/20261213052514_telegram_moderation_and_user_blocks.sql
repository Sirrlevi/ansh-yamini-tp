-- Telegram moderation, report follow-up details, and account-level publishing blocks.
alter table public.abuse_reports
  add column if not exists reporter_contact text,
  add column if not exists reported_user_id uuid references auth.users(id) on delete set null,
  add column if not exists status text not null default 'pending',
  add column if not exists handled_by text,
  add column if not exists handled_at timestamptz,
  add column if not exists notification_status text not null default 'pending',
  add column if not exists notification_error text,
  add column if not exists telegram_message_id bigint;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'abuse_reports_contact_length_check') then
    alter table public.abuse_reports add constraint abuse_reports_contact_length_check
      check (reporter_contact is null or char_length(reporter_contact) <= 160);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'abuse_reports_status_check') then
    alter table public.abuse_reports add constraint abuse_reports_status_check
      check (status in ('pending', 'reviewing', 'resolved', 'dismissed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'abuse_reports_notification_status_check') then
    alter table public.abuse_reports add constraint abuse_reports_notification_status_check
      check (notification_status in ('pending', 'sent', 'failed', 'not_configured'));
  end if;
end $$;

update public.abuse_reports
set status = case when handled then 'resolved' else 'pending' end
where status = 'pending' and handled = true;

create index if not exists abuse_reports_status_created_idx
  on public.abuse_reports (status, created_at desc);
create index if not exists abuse_reports_reported_user_idx
  on public.abuse_reports (reported_user_id, created_at desc);

create table if not exists public.user_blocks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null default 'Abuse report',
  report_id bigint references public.abuse_reports(id) on delete set null,
  created_by text not null,
  created_at timestamptz not null default now()
);
alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from public, anon, authenticated;
grant all on public.user_blocks to service_role;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_current_user_blocked()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks
    where user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_current_user_blocked() from public, anon;
grant execute on function private.is_current_user_blocked() to authenticated;

drop policy if exists proposals_insert_own_drafts on public.proposals;
create policy proposals_insert_own_drafts
  on public.proposals for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and status = 'draft'
    and not (select private.is_current_user_blocked())
    and exists (
      select 1 from public.templates t
      where t.template_key = proposals.template_key and t.is_active = true
    )
  );

drop policy if exists proposals_update_own_drafts on public.proposals;
create policy proposals_update_own_drafts
  on public.proposals for update to authenticated
  using (
    owner_id = (select auth.uid())
    and status = 'draft'
    and not (select private.is_current_user_blocked())
  )
  with check (
    owner_id = (select auth.uid())
    and status = 'draft'
    and not (select private.is_current_user_blocked())
    and exists (
      select 1 from public.templates t
      where t.template_key = proposals.template_key and t.is_active = true
    )
  );

drop policy if exists proposal_media_insert_own on storage.objects;
create policy proposal_media_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'proposal-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name !~ '(^|/)[.][.]?(/|$)'
    and not (select private.is_current_user_blocked())
  );

-- A block denies every share immediately, even if a later cleanup attempt fails.
create or replace function public.lookup_publication(p_hash text)
returns table(state text, proposal_id uuid, snapshot jsonb, expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case
      when p.id is null then 'missing'
      when exists (select 1 from public.user_blocks b where b.user_id = p.owner_id) then 'revoked'
      when p.status = 'revoked' or p.revoked_at is not null then 'revoked'
      when p.status = 'published' and p.expires_at > now() and p.published_snapshot is not null then 'live'
      when p.status in ('published', 'expired') then 'expired'
      else 'missing'
    end,
    p.id,
    case
      when not exists (select 1 from public.user_blocks b where b.user_id = p.owner_id)
        and p.status = 'published' and p.expires_at > now() and p.published_snapshot is not null
      then p.published_snapshot
    end,
    p.expires_at
  from (select 1) one
  left join public.proposals p on p.share_token_hash = p_hash
$$;

revoke all on public.abuse_reports from public, anon, authenticated;
grant all on public.abuse_reports to service_role;
