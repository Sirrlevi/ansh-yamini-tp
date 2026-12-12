-- Reject dot and dot-dot path segments in private media uploads.
begin;
drop policy if exists proposal_media_insert_own on storage.objects;
create policy proposal_media_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'proposal-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and name !~ '(^|/)\.\.?(/|$)'
);
commit;
