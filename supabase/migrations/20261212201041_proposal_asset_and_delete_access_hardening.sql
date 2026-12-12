-- Restrict asset metadata writes to the validated Edge Function and allow owners to delete any proposal.
begin;

revoke insert, update on table public.proposal_assets from authenticated;
revoke insert (proposal_id, storage_path, asset_type, mime_type, size_bytes)
  on table public.proposal_assets from authenticated;
revoke update (storage_path, asset_type, mime_type, size_bytes)
  on table public.proposal_assets from authenticated;
drop policy if exists proposal_assets_insert_own_drafts on public.proposal_assets;
drop policy if exists proposal_assets_update_own_drafts on public.proposal_assets;

drop policy if exists proposals_delete_own_drafts on public.proposals;
drop policy if exists proposals_delete_own on public.proposals;
create policy proposals_delete_own on public.proposals
  for delete to authenticated using (owner_id = (select auth.uid()));

commit;
