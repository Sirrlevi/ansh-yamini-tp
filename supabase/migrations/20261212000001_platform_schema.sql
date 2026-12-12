-- Proposal platform: schema, row level security, publishing/expiry helpers.
-- Security model:
--   * Owners read/write ONLY their own rows (RLS), and only the columns they are granted.
--   * Publication state (token hash, snapshot, expiry, revocation, cleanup) can be changed ONLY through
--     SECURITY DEFINER functions that are executable by service_role (called from Edge Functions).
--   * Public visitors never query tables: Edge Functions call lookup_publication() with a token HASH.

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  template_key text not null unique check (template_key ~ '^[a-z0-9-]{3,40}$'),
  name text not null,
  description text not null default '',
  preview_image text,
  is_active boolean not null default true
);

insert into public.templates (template_key, name, description, preview_image)
values ('classic-interactive', 'Classic Interactive Proposal',
        'The original story: letter, heart game, scratch card, gallery, notes and a gentle Yes / Maybe / No question, with a little bear mascot.',
        '/assets/hearts.jpg');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  avatar_path text check (avatar_path is null or char_length(avatar_path) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default 'Untitled proposal' check (char_length(title) between 1 and 80),
  template_key text not null default 'classic-interactive' references public.templates (template_key),
  draft_config jsonb not null check (jsonb_typeof(draft_config) = 'object' and pg_column_size(draft_config) < 200000),
  published_snapshot jsonb,
  status text not null default 'draft' check (status in ('draft', 'published', 'expired', 'revoked')),
  share_token_hash text unique check (share_token_hash is null or share_token_hash ~ '^[0-9a-f]{64}$'),
  published_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  cleanup_status text not null default 'none' check (cleanup_status in ('none', 'pending', 'done', 'failed')),
  cleanup_attempts int not null default 0,
  cleanup_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index proposals_owner_idx on public.proposals (owner_id, updated_at desc);
create index proposals_live_idx on public.proposals (expires_at) where status = 'published';
create index proposals_cleanup_idx on public.proposals (cleanup_status) where cleanup_status in ('pending', 'failed');

create table public.proposal_assets (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.proposals (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  storage_path text not null unique,
  asset_type text not null check (asset_type in ('image', 'audio')),
  mime_type text not null,
  size_bytes int not null check (size_bytes > 0),
  created_at timestamptz not null default now()
);
create index proposal_assets_proposal_idx on public.proposal_assets (proposal_id);

-- Internal tables: RLS on, no policies, no grants => reachable only with the service role.
create table public.storage_delete_queue (
  id bigserial primary key,
  bucket text not null,
  path text not null,
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  unique (bucket, path)
);
create table public.rate_events (
  id bigserial primary key,
  key text not null,
  action text not null,
  created_at timestamptz not null default now()
);
create index rate_events_lookup_idx on public.rate_events (key, action, created_at desc);
create table public.abuse_reports (
  id bigserial primary key,
  proposal_id uuid references public.proposals (id) on delete set null,
  reason text not null check (reason in ('illegal', 'harassment', 'non-consensual', 'minor-safety', 'spam', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  reporter_hash text,
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.cleanup_runs (
  id bigserial primary key,
  ran_at timestamptz not null default now(),
  summary jsonb not null
);

alter table public.templates enable row level security;
alter table public.profiles enable row level security;
alter table public.proposals enable row level security;
alter table public.proposal_assets enable row level security;
alter table public.storage_delete_queue enable row level security;
alter table public.rate_events enable row level security;
alter table public.abuse_reports enable row level security;
alter table public.cleanup_runs enable row level security;

-- ---------------------------------------------------------------- policies
create policy templates_read on public.templates for select to anon, authenticated using (is_active);

create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy proposals_select_own on public.proposals for select to authenticated using (owner_id = (select auth.uid()));
create policy proposals_insert_own on public.proposals for insert to authenticated with check (owner_id = (select auth.uid()));
create policy proposals_update_own on public.proposals for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy proposals_delete_own on public.proposals for delete to authenticated using (owner_id = (select auth.uid()));

create policy assets_select_own on public.proposal_assets for select to authenticated using (owner_id = (select auth.uid()));
create policy assets_delete_own on public.proposal_assets for delete to authenticated using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------- privileges (column level)
revoke all on all tables in schema public from anon, authenticated;
grant select on public.templates to anon, authenticated;
grant select (id, display_name, avatar_path, created_at, updated_at) on public.profiles to authenticated;
grant update (display_name, avatar_path) on public.profiles to authenticated;
-- Owners can NOT see share_token_hash or published_snapshot, and can NOT write status/expiry/revocation columns.
grant select (id, owner_id, title, template_key, draft_config, status, published_at, expires_at, revoked_at, cleanup_status, created_at, updated_at)
  on public.proposals to authenticated;
grant insert (id, title, template_key, draft_config) on public.proposals to authenticated;
grant update (title, draft_config) on public.proposals to authenticated;
grant delete on public.proposals to authenticated;
-- Assets are registered only by the register-asset Edge Function (service role) after server-side validation.
grant select (id, proposal_id, asset_type, mime_type, size_bytes, created_at) on public.proposal_assets to authenticated;
grant delete on public.proposal_assets to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------- triggers
create function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger proposals_updated before update on public.proposals for each row execute function public.set_updated_at();
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Abuse guard on creation: max 30 proposals per user, max 20 created per hour.
create function public.limit_proposal_creation() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.proposals where owner_id = new.owner_id) >= 30 then
    raise exception 'Proposal limit reached (30). Delete an old proposal first.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.proposals where owner_id = new.owner_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'You are creating proposals too quickly. Please wait a little.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger proposals_limit before insert on public.proposals for each row execute function public.limit_proposal_creation();

-- Deleting an asset row (directly, via cascade from a proposal, or via account deletion) queues its file for removal.
create function public.queue_asset_file_delete() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.storage_delete_queue (bucket, path) values ('proposal-media', old.storage_path) on conflict do nothing;
  return old;
end $$;
create trigger proposal_assets_queue_delete before delete on public.proposal_assets for each row execute function public.queue_asset_file_delete();

-- ---------------------------------------------------------------- storage (private bucket)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proposal-media', 'proposal-media', false, 8388608,
        array['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'audio/ogg', 'audio/mp4', 'audio/x-m4a'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy proposal_media_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'proposal-media' and (storage.foldername(name))[1] = (select auth.uid())::text and name !~ '(^|/)\.\.?(/|$)');
create policy proposal_media_select_own on storage.objects for select to authenticated
  using (bucket_id = 'proposal-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy proposal_media_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'proposal-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------- server-side functions (service role only)
-- lookup_publication: the ONLY place that decides whether a public link works. Uses the database clock.
create function public.lookup_publication(p_hash text)
returns table (state text, proposal_id uuid, snapshot jsonb, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select case
           when p.id is null then 'missing'
           when p.status = 'revoked' or p.revoked_at is not null then 'revoked'
           when p.status = 'published' and p.expires_at > now() and p.published_snapshot is not null then 'live'
           when p.status in ('published', 'expired') then 'expired'
           else 'missing'
         end,
         p.id,
         case when p.status = 'published' and p.expires_at > now() then p.published_snapshot end,
         p.expires_at
  from (select 1) as one
  left join public.proposals p on p.share_token_hash = p_hash
$$;

create function public.publish_proposal(p_owner uuid, p_proposal uuid, p_hash text, p_hours int, p_snapshot jsonb)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_expires timestamptz;
begin
  if p_hours not in (1, 3, 6, 12, 24) then raise exception 'Invalid duration' using errcode = '22023'; end if;
  update public.proposals
     set status = 'published', share_token_hash = p_hash, published_snapshot = p_snapshot,
         published_at = now(), expires_at = now() + make_interval(hours => p_hours),
         revoked_at = null, cleanup_status = 'none', cleanup_attempts = 0, cleanup_error = null
   where id = p_proposal and owner_id = p_owner
   returning expires_at into v_expires;
  if v_expires is null then raise exception 'Proposal not found' using errcode = 'P0002'; end if;
  return v_expires;
end $$;

create function public.revoke_publication(p_owner uuid, p_proposal uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.proposals
     set status = 'revoked', revoked_at = now(), cleanup_status = 'pending', cleanup_attempts = 0
   where id = p_proposal and owner_id = p_owner and status = 'published';
  if not found then raise exception 'No live link to revoke' using errcode = 'P0002'; end if;
end $$;

create function public.mark_expired() returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.proposals set status = 'expired', cleanup_status = 'pending', cleanup_attempts = 0
   where status = 'published' and expires_at <= now();
  get diagnostics n = row_count;
  return n;
end $$;

create function public.consume_rate_limit(p_key text, p_action text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key || ':' || p_action, 0));
  select count(*) into n from public.rate_events
   where key = p_key and action = p_action and created_at > now() - make_interval(secs => p_window_seconds);
  if n >= p_max then return false; end if;
  insert into public.rate_events (key, action) values (p_key, p_action);
  return true;
end $$;

create function public.purge_rate_events() returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.rate_events where created_at < now() - interval '1 day';
  get diagnostics n = row_count;
  return n;
end $$;

-- Uploads that were never registered (failed validation / abandoned) are queued for deletion after 2 hours.
create function public.queue_orphan_uploads() returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.storage_delete_queue (bucket, path)
  select o.bucket_id, o.name from storage.objects o
   where o.bucket_id = 'proposal-media' and o.created_at < now() - interval '2 hours'
     and not exists (select 1 from public.proposal_assets a where a.storage_path = o.name)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create function public.proposal_usage(p_proposal uuid)
returns table (asset_count int, image_count int, total_bytes bigint)
language sql stable security definer set search_path = '' as $$
  select count(*)::int, count(*) filter (where asset_type = 'image')::int, coalesce(sum(size_bytes), 0)::bigint
  from public.proposal_assets where proposal_id = p_proposal
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'lookup_publication(text)', 'publish_proposal(uuid,uuid,text,int,jsonb)', 'revoke_publication(uuid,uuid)',
    'mark_expired()', 'consume_rate_limit(text,text,int,int)', 'purge_rate_events()',
    'queue_orphan_uploads()', 'proposal_usage(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
