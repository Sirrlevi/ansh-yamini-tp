// POST /functions/v1/cleanup   header: x-cleanup-secret   (called by the scheduler, see .github/workflows/cleanup-cron.yml)
// Expiry is enforced at READ time by lookup_publication(); this job only reclaims storage and records.
import { adminClient, json, preflight } from '../_shared/http.ts';
import { safeEqual } from '../_shared/token.ts';
import { cleanupProposal, drainStorageQueue } from '../_shared/cleanup.ts';

declare const Deno: { env: { get(name: string): string | undefined } };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return json(req, 405, { error: 'method_not_allowed' });
  const secret = Deno.env.get('CLEANUP_SECRET');
  const given = req.headers.get('x-cleanup-secret') ?? '';
  if (!secret || secret.length < 24 || !safeEqual(given, secret)) return json(req, 401, { error: 'unauthorized' });

  const admin = adminClient();
  const summary: Record<string, unknown> = {};
  const rpcCount = async (name: string): Promise<number> => {
    const { data, error } = await admin.rpc(name);
    if (error) throw new Error(`${name}: ${error.message}`);
    return Number(data ?? 0);
  };

  try {
    summary.markedExpired = await rpcCount('mark_expired');
    const { data: due } = await admin
      .from('proposals')
      .select('id')
      .in('cleanup_status', ['pending', 'failed'])
      .lt('cleanup_attempts', 8)
      .order('updated_at')
      .limit(50);
    for (const p of due ?? []) await cleanupProposal(admin, p.id as string);
    summary.proposalsCleaned = due?.length ?? 0;
    summary.orphanUploadsQueued = await rpcCount('queue_orphan_uploads');
    summary.storage = await drainStorageQueue(admin, 200);
    summary.rateEventsPurged = await rpcCount('purge_rate_events');
  } catch (e) {
    summary.error = String((e as Error).message ?? e).slice(0, 300);
  }
  await admin.from('cleanup_runs').insert({ summary });
  return json(req, summary.error ? 500 : 200, summary);
});
