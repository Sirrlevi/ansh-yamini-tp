/** Cleanup of expired / revoked publications and queued storage deletions. */
import type { SupabaseClient } from '@supabase/supabase-js';

export const BUCKET = 'proposal-media';

/** Remove queued files from storage. Failed removals stay in the queue and are retried next run. */
export async function drainStorageQueue(admin: SupabaseClient, limit = 200): Promise<{ removed: number; failed: number }> {
  const { data: rows } = await admin.from('storage_delete_queue').select('id, bucket, path, attempts').lt('attempts', 10).order('id').limit(limit);
  let removed = 0;
  let failed = 0;
  for (const row of rows ?? []) {
    const { error } = await admin.storage.from(row.bucket).remove([row.path]);
    if (error) {
      failed++;
      await admin.from('storage_delete_queue').update({ attempts: row.attempts + 1 }).eq('id', row.id);
    } else {
      removed++;
      await admin.from('storage_delete_queue').delete().eq('id', row.id);
    }
  }
  return { removed, failed };
}

/**
 * Clean up one expired/revoked proposal: remove its assets (rows are deleted, a DB trigger queues the files),
 * drop the published snapshot, and mark the cleanup done. The draft text is kept for the owner.
 * Public access is already denied by lookup_publication() whether or not this ran.
 */
export async function cleanupProposal(admin: SupabaseClient, proposalId: string): Promise<void> {
  try {
    const { error: assetError } = await admin.from('proposal_assets').delete().eq('proposal_id', proposalId);
    if (assetError) throw assetError;
    const { error } = await admin
      .from('proposals')
      .update({ published_snapshot: null, cleanup_status: 'done', cleanup_error: null })
      .eq('id', proposalId);
    if (error) throw error;
  } catch (e) {
    const { data } = await admin.from('proposals').select('cleanup_attempts').eq('id', proposalId).maybeSingle();
    await admin
      .from('proposals')
      .update({ cleanup_status: 'failed', cleanup_attempts: (data?.cleanup_attempts ?? 0) + 1, cleanup_error: String((e as Error)?.message ?? e).slice(0, 300) })
      .eq('id', proposalId);
  }
}
