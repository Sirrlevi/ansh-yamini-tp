-- Forward-only repair for the live proposal platform.
-- Restores runtime objects that were absent from the production schema.
alter table public.proposals
  add column if not exists cleanup_status text not null default 'none',
  add column if not exists cleanup_attempts integer not null default 0,
  add column if not exists cleanup_error text;

create table if not exists public.storage_delete_queue (
  id bigserial primary key, bucket text not null, path text not null,
  attempts integer not null default 0, created_at timestamptz not null default now(),
  unique (bucket, path)
);
create table if not exists public.rate_events (
  id bigserial primary key, key text not null, action text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_lookup_idx on public.rate_events (key, action, created_at desc);
create table if not exists public.abuse_reports (
  id bigserial primary key,
  proposal_id uuid references public.proposals(id) on delete set null,
  reason text not null check (reason in ('illegal','harassment','non-consensual','minor-safety','spam','other')),
  details text not null default '' check (char_length(details) <= 1000),
  reporter_hash text, handled boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.cleanup_runs (
  id bigserial primary key, ran_at timestamptz not null default now(), summary jsonb not null
);
alter table public.storage_delete_queue enable row level security;
alter table public.rate_events enable row level security;
alter table public.abuse_reports enable row level security;
alter table public.cleanup_runs enable row level security;
grant all on public.storage_delete_queue, public.rate_events, public.abuse_reports, public.cleanup_runs to service_role;
grant usage, select on all sequences in schema public to service_role;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('proposal-media','proposal-media',false,8388608,
 array['image/jpeg','image/png','image/webp','audio/mpeg','audio/ogg','audio/mp4','audio/x-m4a'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

do $$
begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='proposal_media_insert_own') then
  create policy proposal_media_insert_own on storage.objects for insert to authenticated
   with check(bucket_id='proposal-media' and (storage.foldername(name))[1]=(select auth.uid())::text and name !~ '(^|/)\\.\\.?(/|$)');
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='proposal_media_select_own') then
  create policy proposal_media_select_own on storage.objects for select to authenticated
   using(bucket_id='proposal-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='proposal_media_delete_own') then
  create policy proposal_media_delete_own on storage.objects for delete to authenticated
   using(bucket_id='proposal-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
 end if;
end $$;

create or replace function public.consume_rate_limit(p_key text,p_action text,p_max int,p_window_seconds int)
returns boolean language plpgsql security definer set search_path='' as $$
declare n int;
begin
 if p_max<1 or p_window_seconds<1 then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_key||':'||p_action,0));
 select count(*) into n from public.rate_events where key=p_key and action=p_action
  and created_at>now()-make_interval(secs=>p_window_seconds);
 if n>=p_max then return false; end if;
 insert into public.rate_events(key,action) values(p_key,p_action);
 return true;
end $$;

create or replace function public.publish_proposal(p_owner uuid,p_proposal uuid,p_hash text,p_hours int,p_snapshot jsonb)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare v_expires timestamptz;
begin
 if p_hours not in (1,3,6,12,24) then raise exception 'Invalid duration' using errcode='22023'; end if;
 update public.proposals set status='published',share_token_hash=p_hash,published_snapshot=p_snapshot,
  published_at=now(),expires_at=now()+make_interval(hours=>p_hours),revoked_at=null,
  cleanup_status='none',cleanup_attempts=0,cleanup_error=null
 where id=p_proposal and owner_id=p_owner returning expires_at into v_expires;
 if v_expires is null then raise exception 'Proposal not found' using errcode='P0002'; end if;
 return v_expires;
end $$;

create or replace function public.lookup_publication(p_hash text)
returns table(state text,proposal_id uuid,snapshot jsonb,expires_at timestamptz)
language sql stable security definer set search_path='' as $$
 select case when p.id is null then 'missing'
  when p.status='revoked' or p.revoked_at is not null then 'revoked'
  when p.status='published' and p.expires_at>now() and p.published_snapshot is not null then 'live'
  when p.status in ('published','expired') then 'expired' else 'missing' end,
  p.id,case when p.status='published' and p.expires_at>now() then p.published_snapshot end,p.expires_at
 from (select 1) one left join public.proposals p on p.share_token_hash=p_hash
$$;

create or replace function public.revoke_publication(p_owner uuid,p_proposal uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.proposals set status='revoked',revoked_at=now(),cleanup_status='pending',cleanup_attempts=0
 where id=p_proposal and owner_id=p_owner and status='published';
 if not found then raise exception 'No live link to revoke' using errcode='P0002'; end if;
end $$;

create or replace function public.mark_expired() returns int
language plpgsql security definer set search_path='' as $$
declare n int;
begin
 update public.proposals set status='expired',cleanup_status='pending',cleanup_attempts=0
 where status='published' and expires_at<=now();
 get diagnostics n=row_count; return n;
end $$;

create or replace function public.purge_rate_events() returns int
language plpgsql security definer set search_path='' as $$
declare n int;
begin
 delete from public.rate_events where created_at<now()-interval '1 day';
 get diagnostics n=row_count; return n;
end $$;

create or replace function public.queue_orphan_uploads() returns int
language plpgsql security definer set search_path='' as $$
declare n int;
begin
 insert into public.storage_delete_queue(bucket,path)
 select o.bucket_id,o.name from storage.objects o
 where o.bucket_id='proposal-media' and o.created_at<now()-interval '2 hours'
 and not exists(select 1 from public.proposal_assets a where a.storage_path=o.name)
 on conflict do nothing;
 get diagnostics n=row_count; return n;
end $$;

create or replace function public.proposal_usage(p_proposal uuid)
returns table(asset_count int,image_count int,total_bytes bigint)
language sql stable security definer set search_path='' as $$
 select count(*)::int,count(*) filter(where asset_type='image')::int,coalesce(sum(size_bytes),0)::bigint
 from public.proposal_assets where proposal_id=p_proposal
$$;

create or replace function public.queue_asset_file_delete()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.storage_delete_queue(bucket,path) values('proposal-media',old.storage_path) on conflict do nothing;
 return old;
end $$;

do $$
begin
 if not exists(select 1 from pg_trigger where tgname='proposal_assets_queue_delete' and tgrelid='public.proposal_assets'::regclass) then
  create trigger proposal_assets_queue_delete before delete on public.proposal_assets
   for each row execute function public.queue_asset_file_delete();
 end if;
end $$;

revoke all on function public.consume_rate_limit(text,text,int,int) from public,anon,authenticated;
revoke all on function public.publish_proposal(uuid,uuid,text,int,jsonb) from public,anon,authenticated;
revoke all on function public.lookup_publication(text) from public,anon,authenticated;
revoke all on function public.revoke_publication(uuid,uuid) from public,anon,authenticated;
revoke all on function public.mark_expired() from public,anon,authenticated;
revoke all on function public.purge_rate_events() from public,anon,authenticated;
revoke all on function public.queue_orphan_uploads() from public,anon,authenticated;
revoke all on function public.proposal_usage(uuid) from public,anon,authenticated;
grant execute on function public.consume_rate_limit(text,text,int,int) to service_role;
grant execute on function public.publish_proposal(uuid,uuid,text,int,jsonb) to service_role;
grant execute on function public.lookup_publication(text) to service_role;
grant execute on function public.revoke_publication(uuid,uuid) to service_role;
grant execute on function public.mark_expired() to service_role;
grant execute on function public.purge_rate_events() to service_role;
grant execute on function public.queue_orphan_uploads() to service_role;
grant execute on function public.proposal_usage(uuid) to service_role;
