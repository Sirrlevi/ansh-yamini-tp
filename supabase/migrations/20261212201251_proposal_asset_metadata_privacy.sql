-- Keep internal ownership and storage object paths out of browser-readable asset metadata.
begin;
revoke select (owner_id, storage_path) on table public.proposal_assets from authenticated;
commit;
