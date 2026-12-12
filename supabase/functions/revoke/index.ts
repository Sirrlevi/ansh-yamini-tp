// POST /functions/v1/revoke  { proposalId }   (owner JWT required)
// Marks the link revoked (public access is denied from this instant) and cleans up media right away.
import { adminClient, json, preflight, readJson, requireUser } from '../_shared/http.ts';
import { UUID_RE } from '../_shared/media.ts';
import { cleanupProposal, drainStorageQueue } from '../_shared/cleanup.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight(req);
  if (req.method !== 'POST') return json(req, 405, { error: 'method_not_allowed' });
  const admin = adminClient();
  const user = await requireUser(req, admin);
  if (!user) return json(req, 401, { error: 'unauthorized' });
  const body = await readJson(req, 1024);
  const proposalId = body?.proposalId;
  if (typeof proposalId !== 'string' || !UUID_RE.test(proposalId)) return json(req, 400, { error: 'invalid_proposal' });

  const { error } = await admin.rpc('revoke_publication', { p_owner: user.id, p_proposal: proposalId });
  if (error) return json(req, 404, { error: 'no_live_link' });
  await cleanupProposal(admin, proposalId); // best effort; the scheduled job retries failures
  await drainStorageQueue(admin, 100);
  return json(req, 200, { ok: true });
});
