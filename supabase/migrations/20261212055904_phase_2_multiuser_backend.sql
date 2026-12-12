-- Phase 2: Supabase Auth profiles and owner-scoped proposal drafts.
-- No service-role access is granted to browser clients; publication fields stay private.

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  template_key text not null unique check (template_key ~ '^[a-z0-9][a-z0-9-]{1,63}$'),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  preview_image text,
  is_active boolean not null default true
);

-- This is the existing, working Phase 1 demo template, not a generated user record.
insert into public.templates (template_key, name, description, preview_image, is_active)
values (
  'classic-interactive',
  'Classic Interactive Proposal',
  'An 11-part, swipeable story with a letter reveal, heart-catching mini-game, scratch card, sticker gallery, personal notes and three honest response choices.',
  '/assets/hearts.jpg',
  true
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null default 'Untitled proposal' check (char_length(title) between 1 and 120),
  template_key text not null references public.templates (template_key) on update restrict on delete restrict,
  draft_config jsonb not null default '{}'::jsonb check (jsonb_typeof(draft_config) = 'object'),
  published_snapshot jsonb,
  status text not null default 'draft' check (status in ('draft', 'published', 'revoked')),
  share_token_hash text,
  published_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.proposal_assets (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.proposals (id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  storage_path text not null check (char_length(storage_path) between 1 and 1024),
  asset_type text not null check (asset_type in ('image', 'audio', 'other')),
  mime_type text,
  size_bytes bigint not null check (size_bytes >= 0),
  created_at timestamptz not null default now()
);

create index proposals_owner_status_updated_idx
  on public.proposals (owner_id, status, updated_at desc);
create index proposal_assets_owner_proposal_idx
  on public.proposal_assets (owner_id, proposal_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger proposals_set_updated_at
before update on public.proposals
for each row execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

alter table public.profiles enable row level security;
alter table public.proposals enable row level security;
alter table public.proposal_assets enable row level security;
alter table public.templates enable row level security;

-- Remove Supabase default API-role table privileges before granting the minimum.
revoke all on table public.profiles from public, anon, authenticated;
revoke all on table public.proposals from public, anon, authenticated;
revoke all on table public.proposal_assets from public, anon, authenticated;
revoke all on table public.templates from public, anon, authenticated;
grant usage on schema public to anon, authenticated;

-- Profiles are created only by the auth.users trigger. Owners may read and edit
-- their own display name/avatar path, but cannot change id or timestamps.
grant select (id, display_name, avatar_path, created_at, updated_at)
  on public.profiles to authenticated;
grant update (display_name, avatar_path)
  on public.profiles to authenticated;
create policy profiles_select_own
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update_own
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Public clients can see active template metadata only; no client can edit it.
grant select (id, template_key, name, description, preview_image, is_active)
  on public.templates to anon, authenticated;
create policy templates_read_active
  on public.templates for select to anon, authenticated
  using (is_active = true);

-- Draft clients cannot read or write publication snapshots, token hashes,
-- expiry/revocation state, status, owner_id, or server-managed timestamps.
grant select (id, owner_id, title, template_key, draft_config, status, created_at, updated_at)
  on public.proposals to authenticated;
grant insert (title, template_key, draft_config)
  on public.proposals to authenticated;
grant update (title, template_key, draft_config)
  on public.proposals to authenticated;
grant delete on public.proposals to authenticated;

create policy proposals_select_own_drafts
  on public.proposals for select to authenticated
  using (owner_id = (select auth.uid()) and status = 'draft');
create policy proposals_insert_own_drafts
  on public.proposals for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and status = 'draft'
    and exists (
      select 1 from public.templates t
      where t.template_key = proposals.template_key and t.is_active = true
    )
  );
create policy proposals_update_own_drafts
  on public.proposals for update to authenticated
  using (owner_id = (select auth.uid()) and status = 'draft')
  with check (
    owner_id = (select auth.uid())
    and status = 'draft'
    and exists (
      select 1 from public.templates t
      where t.template_key = proposals.template_key and t.is_active = true
    )
  );
create policy proposals_delete_own_drafts
  on public.proposals for delete to authenticated
  using (owner_id = (select auth.uid()) and status = 'draft');

-- Asset metadata is private and can only be attached to the same owner's draft.
grant select (id, proposal_id, owner_id, storage_path, asset_type, mime_type, size_bytes, created_at)
  on public.proposal_assets to authenticated;
grant insert (proposal_id, storage_path, asset_type, mime_type, size_bytes)
  on public.proposal_assets to authenticated;
grant update (storage_path, asset_type, mime_type, size_bytes)
  on public.proposal_assets to authenticated;
grant delete on public.proposal_assets to authenticated;

create policy proposal_assets_select_own_drafts
  on public.proposal_assets for select to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.proposals p
      where p.id = proposal_assets.proposal_id
        and p.owner_id = (select auth.uid())
        and p.status = 'draft'
    )
  );
create policy proposal_assets_insert_own_drafts
  on public.proposal_assets for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.proposals p
      where p.id = proposal_assets.proposal_id
        and p.owner_id = (select auth.uid())
        and p.status = 'draft'
    )
  );
create policy proposal_assets_update_own_drafts
  on public.proposal_assets for update to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.proposals p
      where p.id = proposal_assets.proposal_id
        and p.owner_id = (select auth.uid())
        and p.status = 'draft'
    )
  )
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.proposals p
      where p.id = proposal_assets.proposal_id
        and p.owner_id = (select auth.uid())
        and p.status = 'draft'
    )
  );
create policy proposal_assets_delete_own_drafts
  on public.proposal_assets for delete to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.proposals p
      where p.id = proposal_assets.proposal_id
        and p.owner_id = (select auth.uid())
        and p.status = 'draft'
    )
  );
